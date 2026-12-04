import JSZip from "jszip";
import { ZipArchive } from "./ZipArchive";

describe("ZipArchive", () => {
  const handler = new ZipArchive();

  test("round trips nested text, binary, and empty files without interpreting them", async () => {
    const files = [
      {
        path: "card/config.json",
        content: new TextEncoder().encode("not JSON"),
      },
      {
        path: "card/assets/image.bin",
        content: new Uint8Array([0, 255, 128, 1]),
      },
      { path: "empty.txt", content: new Uint8Array() },
    ];
    const zip = await handler.exportZip(files);
    expect(zip.type).toBe("application/zip");
    const extracted = await handler.importZip(zip);
    expect(extracted.map((file) => file.path)).toEqual(
      files.map((file) => file.path),
    );
    extracted.forEach((file, index) => {
      expect(Array.from(file.content)).toEqual(
        Array.from(files[index].content),
      );
    });
  });

  test("rejects invalid ZIP data", async () => {
    await expect(handler.importZip(new Blob(["not a ZIP"]))).rejects.toThrow();
  });

  test("represents an empty archive as an empty file array", async () => {
    await expect(
      handler.importZip(await handler.exportZip([])),
    ).resolves.toEqual([]);
  });

  test.each([
    "../outside.txt",
    "/absolute.txt",
    "C:/file.txt",
    "folder\\file.txt",
  ])("rejects unsafe paths on import and export: %s", async (path) => {
    const archive = new JSZip();
    archive.file(path, "data");
    const zip = new Blob([
      await archive.generateAsync({ type: "arraybuffer" }),
    ]);
    await expect(handler.importZip(zip)).rejects.toThrow(
      "Invalid archive file path",
    );
    await expect(
      handler.exportZip([{ path, content: new Uint8Array() }]),
    ).rejects.toThrow("Invalid archive file path");
  });

  test("rejects duplicate export paths instead of silently dropping a file", async () => {
    const file = { path: "same.txt", content: new Uint8Array([1]) };
    await expect(handler.exportZip([file, file])).rejects.toThrow(
      "Duplicate archive file path",
    );
  });
});
