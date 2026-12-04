import {
  IndexedDbCustomCardRepository,
  type CustomCardRepository,
} from "@/storage";
import type { CustomCardArchive } from "@/shared/types/CustomCardArchive";
import type { CustomCardBundle } from "@/shared/classes/CustomCard/CustomCardBridge";
import { parseCustomCardPackage } from "@/shared/classes/CustomCard/parseCustomCardPackage";
import {
  registerCustomCardType,
  cardTypes,
} from "@/shared/classes/Cards/CardTypes";
import { ZipArchive } from "@/shared/classes/ZipArchive";
import { newId } from "@/shared/types/UUID";
import { Observable } from "./Observable";

export interface CustomCardLibraryState {
  status: "loading" | "ready" | "error";
  archives: readonly CustomCardArchive[];
  warnings: readonly {
    archiveId: string;
    kind: "files-only" | "install-error";
    message: string;
  }[];
  error: string | null;
}
const initial: CustomCardLibraryState = {
  status: "loading",
  archives: [],
  warnings: [],
  error: null,
};
const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/** Restores installed card definitions before saved decks are hydrated. */
export class CustomCardService extends Observable {
  private static instance: CustomCardService | null = null;
  private state = initial;
  private loading: Promise<void> | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private installed = new Map<
    string,
    { signature: string; remove: () => void }
  >();
  private disposed = false;

  constructor(
    private readonly repository: CustomCardRepository = new IndexedDbCustomCardRepository(),
  ) {
    super();
  }
  static getInstance(): CustomCardService {
    return (this.instance ??= new CustomCardService());
  }
  static resetForTests(repository?: CustomCardRepository): CustomCardService {
    this.instance?.dispose();
    return (this.instance = new CustomCardService(repository));
  }
  getSnapshot = (): CustomCardLibraryState => this.state;
  getServerSnapshot = (): CustomCardLibraryState => initial;
  private update(state: CustomCardLibraryState) {
    this.state = state;
    this.notify();
  }

  ready = (): Promise<void> => {
    if (this.disposed)
      return Promise.reject(new Error("Custom card library was closed."));
    this.loading ??= this.restore().catch((error: unknown) => {
      this.loading = null;
      this.update({ ...this.state, status: "error", error: message(error) });
      throw error;
    });
    return this.loading;
  };
  private async restore() {
    this.update({ ...this.state, status: "loading", error: null });
    const archives = (await this.repository.list()).sort(
      (a, b) => a.importedAt - b.importedAt || a.id.localeCompare(b.id),
    );
    if (this.disposed) throw new Error("Custom card library was closed.");
    const warnings: {
      archiveId: string;
      kind: "files-only" | "install-error";
      message: string;
    }[] = [];
    for (const archive of archives) {
      try {
        const bundle = parseCustomCardPackage(archive.files);
        if (bundle) this.install(bundle);
        else
          warnings.push({
            archiveId: archive.id,
            kind: "files-only",
            message:
              "Files are stored, but this archive has no manifest.json and has not installed a card type.",
          });
      } catch (error) {
        warnings.push({
          archiveId: archive.id,
          kind: "install-error",
          message: `Stored files could not be installed: ${message(error)}`,
        });
      }
    }
    this.update({ status: "ready", archives, warnings, error: null });
  }
  private check(bundle: CustomCardBundle): boolean {
    const existing = this.installed.get(bundle.manifest.id);
    if (existing?.signature === JSON.stringify(bundle)) return false;
    if (existing || Object.hasOwn(cardTypes, bundle.manifest.id))
      throw new Error(
        `Card type "${bundle.manifest.id}" is already installed with different source or metadata. Use a new type id for an incompatible package.`,
      );
    return true;
  }
  private install(bundle: CustomCardBundle) {
    if (!this.check(bundle)) return;
    const remove = registerCustomCardType(bundle.manifest, bundle.code);
    this.installed.set(bundle.manifest.id, {
      signature: JSON.stringify(bundle),
      remove,
    });
  }

  importArchive(deckId: string, file: File): Promise<CustomCardArchive> {
    const operation = this.queue.then(() => this.importOne(deckId, file));
    this.queue = operation.catch(() => {});
    return operation;
  }
  private async importOne(
    deckId: string,
    file: File,
  ): Promise<CustomCardArchive> {
    await this.ready();
    let files;
    try {
      files = await new ZipArchive().importZip(file);
    } catch {
      throw new Error(
        "Could not import the ZIP. Choose a valid, unencrypted ZIP with relative file paths.",
      );
    }
    if (!files.length)
      throw new Error(
        "This ZIP contains no files. Choose a ZIP with custom card files.",
      );
    const bundle = parseCustomCardPackage(files);
    if (bundle) this.check(bundle);
    const archive: CustomCardArchive = {
      id: newId(),
      deckId,
      name: file.name,
      files,
      importedAt: Date.now(),
    };
    await this.repository.save(archive);
    if (this.disposed) return archive;
    const warnings = [...this.state.warnings];
    try {
      if (bundle) this.install(bundle);
      else
        warnings.push({
          archiveId: archive.id,
          kind: "files-only",
          message:
            "Files are stored, but this archive has no manifest.json and has not installed a card type.",
        });
    } catch (error) {
      warnings.push({
        archiveId: archive.id,
        kind: "install-error",
        message: `Stored files could not be installed: ${message(error)}`,
      });
    }
    this.update({
      ...this.state,
      status: "ready",
      archives: [...this.state.archives, archive],
      warnings,
      error: null,
    });
    return archive;
  }
  dispose() {
    this.disposed = true;
    for (const entry of this.installed.values()) entry.remove();
    this.installed.clear();
  }
}
