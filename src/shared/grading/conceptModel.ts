import type { Tokenizer } from "@huggingface/tokenizers";
import type * as Ort from "onnxruntime-web";
import { encodePair } from "./encodePair";

const MODEL_DIR = "/models/asag";
const ORT_WASM = "/ort/ort-wasm-simd-threaded.wasm";

export interface ConceptModel {
  ort: typeof Ort;
  session: Ort.InferenceSession;
  tokenizer: Tokenizer;
}

let loading: Promise<ConceptModel> | null = null;
let running: Promise<unknown> = Promise.resolve();

export function loadConceptModel(): Promise<ConceptModel> {
  loading ??= load().catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

async function load(): Promise<ConceptModel> {
  const [ort, { Tokenizer }, tokenizerJson, tokenizerConfig] =
    await Promise.all([
      import("onnxruntime-web/wasm"),
      import("@huggingface/tokenizers"),
      fetchJson(`${MODEL_DIR}/tokenizer.json`),
      fetchJson(`${MODEL_DIR}/tokenizer_config.json`),
    ]);
  ort.env.wasm.wasmPaths = { wasm: ORT_WASM };
  ort.env.wasm.numThreads = 1;
  const session = await ort.InferenceSession.create(`${MODEL_DIR}/model.onnx`, {
    executionProviders: ["wasm"],
  });
  return {
    ort,
    session,
    tokenizer: new Tokenizer(tokenizerJson, tokenizerConfig),
  };
}

async function fetchJson(url: string): Promise<object> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}

export async function predictConceptScore(
  student: string,
  reference: string,
): Promise<number> {
  const model = await loadConceptModel();
  const result = running.then(() => runModel(model, student, reference));
  running = result.catch(() => undefined);
  return result;
}

export async function runModel(
  { ort, session, tokenizer }: ConceptModel,
  student: string,
  reference: string,
): Promise<number> {
  const { inputIds, tokenTypeIds } = encodePair(tokenizer, student, reference);
  const dims = [1, inputIds.length];
  const int64 = (values: number[]) =>
    new ort.Tensor("int64", BigInt64Array.from(values, BigInt), dims);

  const { score } = await session.run({
    input_ids: int64(inputIds),
    token_type_ids: int64(tokenTypeIds),
    attention_mask: new ort.Tensor(
      "float32",
      new Float32Array(inputIds.length).fill(1),
      dims,
    ),
  });
  return Number(score.data[0]);
}
