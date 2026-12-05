import JSZip from "jszip";
import type {
  ArchiveFile,
  CustomCardExporter,
  CustomCardImporter,
} from "../types/ZipImportExportInterfaces";

export const validateArchivePath = (path: string): void => {
  if (
    !path ||
    /[\\:\0]/.test(path) ||
    path.split("/").some((part) => !part || part === "." || part === "..")
  ) {
    throw new Error(`Invalid archive file path: ${path}`);
  }
};

/** Browser-compatible ZIP handling; file contents are never parsed or executed. */
export class ZipArchive implements CustomCardImporter, CustomCardExporter {
  async importZip(zip: Blob): Promise<ArchiveFile[]> {
    const archive = await JSZip.loadAsync(await zip.arrayBuffer(), {
      checkCRC32: true,
    });
    const files: ArchiveFile[] = [];
    for (const entry of Object.values(archive.files)) {
      if (entry.dir) continue;
      // Validate the original path before JSZip's path sanitization can hide it.
      validateArchivePath(entry.unsafeOriginalName ?? entry.name);
      files.push({
        path: entry.name,
        content: await entry.async("uint8array"),
      });
    }
    return files;
  }

  async exportZip(files: readonly ArchiveFile[]): Promise<Blob> {
    const archive = new JSZip();
    const paths = new Set<string>();
    for (const file of files) {
      validateArchivePath(file.path);
      if (paths.has(file.path)) {
        throw new Error(`Duplicate archive file path: ${file.path}`);
      }
      paths.add(file.path);
      archive.file(file.path, file.content);
    }
    const data = await archive.generateAsync({
      type: "arraybuffer",
      compression: "DEFLATE",
    });
    return new Blob([data], { type: "application/zip" });
  }
}
