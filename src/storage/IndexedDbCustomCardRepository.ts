import type { CustomCardArchive } from "@/shared/types/CustomCardArchive";
import type { CustomCardRepository } from "./CustomCardRepository";

const DATABASE = "quizlet-bb.custom-cards";
const STORE = "archives";

/** IndexedDB structured-clones Uint8Arrays, preserving binary contents and paths. */
export class IndexedDbCustomCardRepository implements CustomCardRepository {
  private connection: Promise<IDBDatabase> | null = null;
  constructor(
    private readonly factory?: IDBFactory,
    private readonly databaseName = DATABASE,
  ) {}

  private open(): Promise<IDBDatabase> {
    if (this.connection) return this.connection;
    const factory = this.factory ?? globalThis.indexedDB;
    if (!factory)
      return Promise.reject(
        new Error(
          "IndexedDB is unavailable. Custom card packages cannot be stored in this browser.",
        ),
      );
    this.connection = new Promise<IDBDatabase>((resolve, reject) => {
      const request = factory.open(this.databaseName, 1);
      let settled = false;
      request.onupgradeneeded = () => {
        const store = request.result.createObjectStore(STORE, {
          keyPath: "id",
        });
        store.createIndex("deckId", "deckId");
      };
      request.onblocked = () => {
        settled = true;
        reject(
          new Error(
            "Custom card storage is blocked by another tab. Close that tab and try again.",
          ),
        );
      };
      request.onerror = () => {
        settled = true;
        reject(
          request.error ?? new Error("Could not open custom card storage."),
        );
      };
      request.onsuccess = () => {
        const db = request.result;
        if (settled) {
          db.close();
          return;
        }
        settled = true;
        db.onversionchange = () => {
          db.close();
          this.connection = null;
        };
        resolve(db);
      };
    }).catch((error: unknown) => {
      this.connection = null;
      throw error;
    });
    return this.connection;
  }

  private async transaction<T>(
    mode: IDBTransactionMode,
    operation: (store: IDBObjectStore) => IDBRequest<T>,
  ): Promise<T> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      let value: T;
      let request: IDBRequest<T>;
      transaction.oncomplete = () => resolve(value);
      transaction.onabort = transaction.onerror = () =>
        reject(
          transaction.error ??
            request?.error ??
            new Error("Custom card storage transaction was aborted."),
        );
      try {
        request = operation(transaction.objectStore(STORE));
        request.onsuccess = () => {
          value = request.result;
        };
      } catch (error) {
        transaction.abort();
        reject(error);
      }
    });
  }

  async list(): Promise<CustomCardArchive[]> {
    return this.transaction("readonly", (store) => store.getAll());
  }
  async save(archive: CustomCardArchive): Promise<void> {
    const snapshot: CustomCardArchive = {
      ...archive,
      files: archive.files.map((file) => ({
        path: file.path,
        content: new Uint8Array(file.content),
      })),
    };
    await this.transaction("readwrite", (store) => store.put(snapshot));
  }
  async close(): Promise<void> {
    const connection = this.connection;
    this.connection = null;
    if (connection) (await connection.catch(() => null))?.close();
  }
}
