# Concept-grading model

Concept flashcards are auto-graded in the browser by the ASAG model trained in the
`byu-cs474` `ASAG_project.ipynb` notebook. The browser runs an ONNX export of it with
`onnxruntime-web` and tokenizes with the `bert-base-uncased` tokenizer files saved next
to it.

**What it produces:** `public/models/asag/` holds:

- `model.onnx`
- `tokenizer.json`
- `tokenizer_config.json`

**What the model does:**

- **Inputs:** `input_ids` (int64), `token_type_ids` (int64) and `attention_mask` (float32), all `[batch, seq]`. They
  come from tokenizing `(student_answer, reference_answer)` in that order, truncated to 256 tokens.
- **Output:** `score`, shaped `[batch, 1]`, in `[0, 1]`.
- **How the app scores it:** it shows `ceil(score × 5)` stars, clamped to 1–5. See `src/shared/grading/conceptModel.ts`.

## Re-exporting

This needs a Python environment with `torch`, `transformers`, `onnx`, `onnxscript` and
`onnxruntime`.

```bash
python scripts/model/export_onnx.py path/to/base_model.pth
```

**For the large model:** add `--layers 8 --heads 8`.

**On Windows:** set `PYTHONIOENCODING=utf-8` if the console can't print torch's emoji.

**Parity check:** the script compares onnxruntime with PyTorch on a few sample pairs and fails if they differ. It also
prints each pair's reference score and token ids.

**Keep the classes in sync:** the model classes in `export_onnx.py` are copied from the notebook. If the architecture
changes there, change it here too.
