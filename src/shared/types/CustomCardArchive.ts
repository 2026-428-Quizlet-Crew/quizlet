import type { ArchiveFile } from "./ZipImportExportInterfaces";
import type { UUID } from "./UUID";

/** An uploaded package, including every original file as binary data. */
export interface CustomCardArchive {
  id: UUID;
  deckId: UUID;
  name: string;
  files: ArchiveFile[];
  importedAt: number;
}
