import { parseCustomCardPackage } from "./parseCustomCardPackage";
import { exampleManifest } from "./example";
import type { ArchiveFile } from "@/shared/types/ZipImportExportInterfaces";

const encode = (value: string) => new TextEncoder().encode(value);
const packageFiles = (manifest: unknown = exampleManifest): ArchiveFile[] => [
  { path: "package/manifest.json", content: encode(JSON.stringify(manifest)) },
  { path: "package/card.jsx", content: encode("function Card() {}") },
];

test("resolves an entry relative to the manifest directory", () => {
  expect(parseCustomCardPackage(packageFiles())).toEqual({
    manifest: exampleManifest,
    code: "function Card() {}",
  });
});

test("file-only archives remain valid for storage", () => {
  expect(
    parseCustomCardPackage([
      { path: "asset.bin", content: new Uint8Array([0, 255]) },
    ]),
  ).toBeNull();
});

test.each([
  { ...exampleManifest, version: 1 },
  { ...exampleManifest, id: "definition" },
  { ...exampleManifest, id: "__proto__" },
  { ...exampleManifest, minHeight: -1 },
  { ...exampleManifest, entry: "../outside.jsx" },
  { ...exampleManifest, entry: "/absolute.jsx" },
  { ...exampleManifest, entry: "https://example.com/card.jsx" },
  { ...exampleManifest, entry: "missing.jsx" },
])("rejects invalid or incompatible manifests: %j", (manifest) => {
  expect(() => parseCustomCardPackage(packageFiles(manifest))).toThrow();
});

test("rejects ambiguous manifests and invalid UTF-8", () => {
  expect(() =>
    parseCustomCardPackage([
      ...packageFiles(),
      {
        path: "manifest.json",
        content: encode(JSON.stringify(exampleManifest)),
      },
    ]),
  ).toThrow("exactly one");
  expect(() =>
    parseCustomCardPackage([
      { path: "manifest.json", content: new Uint8Array([255]) },
    ]),
  ).toThrow("UTF-8");
  const files = packageFiles();
  files[1].content = new Uint8Array([255]);
  expect(() => parseCustomCardPackage(files)).toThrow("UTF-8");
});
