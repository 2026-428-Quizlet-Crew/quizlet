import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import * as ort from "onnxruntime-web";
import { type ConceptModel, runModel } from "./conceptModel";
import { loadTokenizer, MODEL_DIR, PYTHON_REFERENCE } from "./testFixtures";

// Runs the real exported model, so it checks the whole TypeScript path (tokens,
// tensors, ONNX) against PyTorch's outputs. onnxruntime-web loads its wasm glue
// with a dynamic import(), which Jest only allows with Node's
// --experimental-vm-modules flag, so this runs under `pnpm test:model`.
const vmModulesEnabled = "SourceTextModule" in vm;

(vmModulesEnabled ? describe : describe.skip)("runModel", () => {
  let model: ConceptModel;

  beforeAll(async () => {
    ort.env.wasm.numThreads = 1;
    const session = await ort.InferenceSession.create(
      readFileSync(join(MODEL_DIR, "model.onnx")),
    );
    model = { ort, session, tokenizer: loadTokenizer() };
  }, 30_000);

  afterAll(() => model?.session.release());

  test.each(PYTHON_REFERENCE)(
    "matches PyTorch for $student",
    async ({ student, reference, output }) => {
      expect(await runModel(model, student, reference)).toBeCloseTo(output, 4);
    },
  );
});
