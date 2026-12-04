/** A file in an archive, independent of the custom card's file formats. */
export interface ArchiveFile {
  /** Relative path inside the ZIP, including any parent folders. */
  path: string;
  content: Uint8Array;
}

/** Extracts a custom card's files from an uploaded ZIP. */
export interface CustomCardImporter {
  importZip(zip: Blob): Promise<ArchiveFile[]>;
}

/** Packages a custom card's files into a ZIP for download. */
export interface CustomCardExporter {
  exportZip(files: readonly ArchiveFile[]): Promise<Blob>;
}
