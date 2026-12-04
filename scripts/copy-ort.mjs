// Copies onnxruntime-web's WebAssembly binary into public/ort/ so the concept
// grader (src/shared/grading/conceptModel.ts) can load it from our own origin,
// at the version that's installed. Runs before `dev` and `build`.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const FILES = ["ort-wasm-simd-threaded.wasm"];

const require = createRequire(import.meta.url);
// The package doesn't export package.json, so find dist/ from its main file.
const ortDist = dirname(require.resolve("onnxruntime-web"));
const out = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "public",
  "ort",
);

mkdirSync(out, { recursive: true });
for (const file of FILES) {
  copyFileSync(join(ortDist, file), join(out, file));
}
console.log(`Copied ${FILES.join(", ")} to public/ort/`);
