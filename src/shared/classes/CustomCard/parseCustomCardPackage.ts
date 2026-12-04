import type { ArchiveFile } from "@/shared/types/ZipImportExportInterfaces";
import type { CustomCardBundle } from "./CustomCardBridge";
import type { CustomCardManifest } from "./CustomCardManifest";
import { isRecord } from "./validation";

const relativePath = (value: string) =>
  !!value &&
  !/[\\:\0]/.test(value) &&
  value
    .split("/")
    .every((part) => part !== "" && part !== "." && part !== "..");

/** Missing manifests are allowed for file-only archives; malformed packages are rejected. */
export const parseCustomCardPackage = (
  files: readonly ArchiveFile[],
): CustomCardBundle | null => {
  const manifests = files.filter(
    (file) =>
      file.path === "manifest.json" || file.path.endsWith("/manifest.json"),
  );
  if (!manifests.length) return null;
  if (manifests.length !== 1)
    throw new Error(
      "A custom card ZIP must contain exactly one manifest.json.",
    );
  let value: unknown;
  try {
    value = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(manifests[0].content),
    );
  } catch {
    throw new Error("manifest.json must contain valid UTF-8 JSON.");
  }
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    !value.id.trim() ||
    typeof value.version !== "string" ||
    !value.version.trim() ||
    typeof value.label !== "string" ||
    !value.label.trim() ||
    typeof value.description !== "string" ||
    typeof value.entry !== "string" ||
    !relativePath(value.entry) ||
    (value.minHeight !== undefined &&
      (typeof value.minHeight !== "number" ||
        !Number.isFinite(value.minHeight) ||
        value.minHeight <= 0))
  ) {
    throw new Error(
      "manifest.json needs id, version, label, description and a relative entry path; minHeight must be positive when provided.",
    );
  }
  if (
    ["__proto__", "constructor", "prototype", "definition", "concept"].includes(
      value.id,
    )
  )
    throw new Error(`Card type id "${value.id}" is reserved.`);
  const base = manifests[0].path.slice(0, -"manifest.json".length);
  const entry = files.find((file) => file.path === `${base}${value.entry}`);
  if (!entry)
    throw new Error(
      `Entry script "${base}${value.entry}" was not found in the ZIP.`,
    );
  let code: string;
  try {
    code = new TextDecoder("utf-8", { fatal: true }).decode(entry.content);
  } catch {
    throw new Error("The custom card entry script must be valid UTF-8 text.");
  }
  if (!code.trim()) throw new Error("The custom card entry script is empty.");
  const manifest: CustomCardManifest = {
    id: value.id,
    version: value.version,
    label: value.label,
    description: value.description,
    entry: value.entry,
  };
  if (value.minHeight !== undefined)
    manifest.minHeight = value.minHeight as number;
  return { manifest, code };
};
