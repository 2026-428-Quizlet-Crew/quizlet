import type { ArchiveFile } from "@/shared/types/ZipImportExportInterfaces";
import { validateArchivePath } from "../ZipArchive";
import { parseCustomCardPackage } from "./parseCustomCardPackage";
import { isRecord } from "./validation";
import type { CustomCardBundle } from "./CustomCardBridge";

/** Compare metadata by value, independent of JSON property insertion order. */
export const customCardBundleSignature = ({
  manifest,
  code,
}: CustomCardBundle): string =>
  JSON.stringify([
    manifest.id,
    manifest.version,
    manifest.label,
    manifest.description,
    manifest.entry,
    manifest.minHeight ?? null,
    code,
  ]);

/** JSON-safe copy of an installed package, including its auxiliary binary files. */
export interface CustomCardPackage {
  name: string;
  files: { path: string; base64: string }[];
}

export const encodeCustomCardPackage = (
  name: string,
  files: readonly ArchiveFile[],
): CustomCardPackage => ({
  name,
  files: files.map(({ path, content }) => {
    let binary = "";
    for (let offset = 0; offset < content.length; offset += 8192)
      binary += String.fromCharCode(...content.subarray(offset, offset + 8192));
    return { path, base64: btoa(binary) };
  }),
});

/** Validates untrusted packages without registering or executing their source. */
export const decodeCustomCardPackages = (value: unknown) => {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error("customCards must be a list.");
  const ids = new Set<string>();
  return value.map((raw: unknown) => {
    if (
      !isRecord(raw) ||
      typeof raw.name !== "string" ||
      !Array.isArray(raw.files)
    )
      throw new Error("Each custom card package needs a name and files list.");
    const paths = new Set<string>();
    const files = raw.files.map((file: unknown): ArchiveFile => {
      if (
        !isRecord(file) ||
        typeof file.path !== "string" ||
        typeof file.base64 !== "string"
      )
        throw new Error("Custom card files need a path and base64 contents.");
      validateArchivePath(file.path);
      if (paths.has(file.path))
        throw new Error(`Duplicate custom card file: ${file.path}`);
      paths.add(file.path);
      let binary: string;
      try {
        binary = atob(file.base64);
        if (btoa(binary) !== file.base64)
          throw new Error("Noncanonical base64");
      } catch {
        throw new Error(`Invalid base64 contents for "${file.path}".`);
      }
      return {
        path: file.path,
        content: Uint8Array.from(binary, (char) => char.charCodeAt(0)),
      };
    });
    const bundle = parseCustomCardPackage(files);
    if (!bundle)
      throw new Error("An embedded custom card package needs manifest.json.");
    if (ids.has(bundle.manifest.id))
      throw new Error(`Duplicate custom card type "${bundle.manifest.id}".`);
    ids.add(bundle.manifest.id);
    return { name: raw.name, files, bundle };
  });
};
