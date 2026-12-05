import "@testing-library/jest-dom";
import { TextEncoder, TextDecoder } from "node:util";
import { serialize, deserialize } from "node:v8";

// jsdom omits these browser APIs; IndexedDB needs a clone that preserves typed arrays.
Object.defineProperty(globalThis, "TextEncoder", {
  configurable: true,
  value: TextEncoder,
});
Object.defineProperty(globalThis, "TextDecoder", {
  configurable: true,
  value: TextDecoder,
});
if (!globalThis.structuredClone) {
  Object.defineProperty(globalThis, "structuredClone", {
    configurable: true,
    value: (value: unknown) => deserialize(serialize(value)),
  });
}
