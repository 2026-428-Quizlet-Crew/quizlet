"""Export the ASAG concept-grading model (.pth state_dict) to ONNX for the browser.

The model classes below are copied from ASAG_project.ipynb (byu-cs474) and must stay
in sync with the checkpoint. See scripts/model/README.md for usage.
"""

import argparse
import math
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from transformers import AutoTokenizer

TOKENIZER_NAME = "bert-base-uncased"
MAX_LENGTH = 256  # Matches the tokenization used in training.
REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_OUT_DIR = REPO_ROOT / "public" / "models" / "asag"


# --- Model definition (from ASAG_project.ipynb) ---------------------------------------


class PositionalEncoding(nn.Module):
    def __init__(self, d_model, dropout, max_len=5000):
        super().__init__()
        self.dropout = nn.Dropout(p=dropout)
        pe = torch.zeros(max_len, d_model)
        position = torch.arange(0, max_len).unsqueeze(1).float()
        div_term = 1 / (10000 ** (torch.arange(0.0, d_model, 2) / d_model))
        pe[:, 0::2] = torch.sin(position * div_term)
        pe[:, 1::2] = torch.cos(position * div_term)
        self.register_buffer("pe", pe.unsqueeze(0))

    def forward(self, x):
        return self.dropout(x + self.pe[:, : x.size(1)])


class ScaledEmbedding(nn.Module):
    def __init__(self, num_embeddings, embedding_dim):
        super().__init__()
        self.embedding = nn.Embedding(num_embeddings, embedding_dim)

    def forward(self, x):
        return self.embedding(x) * math.sqrt(self.embedding.embedding_dim)


class MultiHeadedAttention(nn.Module):
    def __init__(self, h, d_model):
        super().__init__()
        embedding_dim = d_model // h
        self.q_head = nn.ModuleList([nn.Linear(d_model, embedding_dim) for _ in range(h)])
        self.k_head = nn.ModuleList([nn.Linear(d_model, embedding_dim) for _ in range(h)])
        self.v_head = nn.ModuleList([nn.Linear(d_model, embedding_dim) for _ in range(h)])

    def forward(self, q_seq_embedding, kv_seq_embedding, mask):
        concat_list = []
        for q_head, k_head, v_head in zip(self.q_head, self.k_head, self.v_head):
            query = q_head(q_seq_embedding)
            key, value = k_head(kv_seq_embedding), v_head(kv_seq_embedding)
            concat_list.append(F.scaled_dot_product_attention(query, key, value, mask))
        return torch.cat(concat_list, dim=-1)


class EncoderLayer(nn.Module):
    def __init__(self, d_model, d_ff, h, dropout=0.1):
        super().__init__()
        self.multi_headed_attention = MultiHeadedAttention(h, d_model)
        self.layer_norm1 = nn.LayerNorm(d_model)
        self.dropout1 = nn.Dropout(p=dropout)
        self.feed_forward = nn.Sequential(
            nn.Linear(d_model, d_ff),
            nn.ReLU(),
            nn.Linear(d_ff, d_model),
        )
        self.dropout2 = nn.Dropout(p=dropout)
        self.layer_norm2 = nn.LayerNorm(d_model)

    def forward(self, x, mask):
        x = self.layer_norm1(x + self.dropout1(self.multi_headed_attention(x, x, mask)))
        return self.layer_norm2(x + self.dropout2(self.feed_forward(x)))


class TransformerEncoder(nn.Module):
    def __init__(self, vocab_size, N=4, d_model=256, d_ff=512, h=4, dropout=0.1):
        super().__init__()
        self.token_embedding = ScaledEmbedding(vocab_size, d_model)
        self.segment_embedding = nn.Embedding(2, d_model)
        self.position = PositionalEncoding(d_model, dropout)
        self.encoders = nn.ModuleList([EncoderLayer(d_model, d_ff, h, dropout) for _ in range(N)])
        self.linear = nn.Linear(d_model, 1)
        self.sigmoid = nn.Sigmoid()

    def forward(self, input_ids, token_type_ids, mask):
        x = self.token_embedding(input_ids) + self.segment_embedding(token_type_ids)
        x = self.position(x)
        for encoder in self.encoders:
            # The float mask is *added* to the attention scores (that's how it was trained).
            x = encoder(x, mask.unsqueeze(1))
        pooled = (x * mask.unsqueeze(-1)).sum(dim=1) / mask.unsqueeze(-1).sum(dim=1)
        return self.sigmoid(self.linear(pooled))


# --- Export ----------------------------------------------------------------------------

SAMPLES = [
    ("It is an irrational number", "It is an irrational number"),
    ("It is not a rational number", "It is an irrational number"),
    ("It is a prime number", "It is an irrational number"),
    ("I don't know", "It is an irrational number"),
    (
        "Mitochondria make energy for the cell by producing ATP.",
        "The mitochondria is the powerhouse of the cell; it produces ATP through cellular respiration.",
    ),
]


def tokenize(tokenizer, student, reference):
    t = tokenizer(student, reference, truncation=True, max_length=MAX_LENGTH, return_tensors="pt")
    return t["input_ids"], t["token_type_ids"], t["attention_mask"].to(torch.float32)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("checkpoint", type=Path, help="Path to the .pth state_dict")
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)
    parser.add_argument("--layers", type=int, default=4, help="N (base=4, large=8)")
    parser.add_argument("--heads", type=int, default=4, help="h (base=4, large=8)")
    parser.add_argument("--d-model", type=int, default=128)
    parser.add_argument("--d-ff", type=int, default=512)
    args = parser.parse_args()

    tokenizer = AutoTokenizer.from_pretrained(TOKENIZER_NAME)
    model = TransformerEncoder(
        len(tokenizer), N=args.layers, d_model=args.d_model, d_ff=args.d_ff, h=args.heads
    )
    model.load_state_dict(torch.load(args.checkpoint, map_location="cpu", weights_only=True))
    model.eval()

    args.out_dir.mkdir(parents=True, exist_ok=True)
    onnx_path = args.out_dir / "model.onnx"

    example = tokenize(tokenizer, *SAMPLES[1])
    axes = {0: "batch", 1: "sequence"}
    # The TorchScript exporter is used because the dynamo exporter only supports 4D
    # query/key/value in scaled_dot_product_attention, and this model passes 3D.
    with torch.no_grad():
        torch.onnx.export(
            model,
            example,
            str(onnx_path),
            input_names=["input_ids", "token_type_ids", "attention_mask"],
            output_names=["score"],
            dynamic_axes={"input_ids": axes, "token_type_ids": axes, "attention_mask": axes},
            opset_version=17,
            dynamo=False,
        )
    print(f"Wrote {onnx_path} ({onnx_path.stat().st_size / 1e6:.1f} MB)")

    tokenizer.save_pretrained(args.out_dir)
    print(f"Wrote tokenizer files to {args.out_dir}")

    # Parity check: PyTorch vs onnxruntime on the same tokens.
    import onnxruntime as ort

    session = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
    print("\nReference scores (student | reference -> raw, stars=ceil(raw*5)):")
    for student, reference in SAMPLES:
        ids, types, mask = tokenize(tokenizer, student, reference)
        with torch.no_grad():
            expected = model(ids, types, mask).item()
        actual = session.run(
            None,
            {"input_ids": ids.numpy(), "token_type_ids": types.numpy(), "attention_mask": mask.numpy()},
        )[0].item()
        assert np.isclose(expected, actual, atol=1e-4), f"mismatch: torch={expected} onnx={actual}"
        stars = min(5, max(1, math.ceil(actual * 5)))
        print(f"  {student!r} | {reference!r} -> {actual:.6f}, stars={stars}")
        print(f"    input_ids={ids[0].tolist()}")
    print("\nParity check passed.")


if __name__ == "__main__":
    main()
