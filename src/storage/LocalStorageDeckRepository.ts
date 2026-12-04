import { DeckInstance, type DeckDto } from "@/shared/classes";
import type { DeckRepository } from "./DeckRepository";
import { StorageLocation } from "@/shared/types/StorageLocation";
import { type UUID } from "@/shared/types/UUID";

const STORAGE_KEY = "quizlet-bb.decks";

type StoredDeckDtos = Record<UUID, DeckDto>;

export class LocalStorageDeckRepository implements DeckRepository {
  readonly location = StorageLocation.Local;

  /** Skips (and logs) a deck that can't be loaded, so the rest still list. */
  async list(): Promise<DeckInstance[]> {
    return Object.values(this.read()).flatMap((dto) => {
      try {
        return [DeckInstance.fromDto(dto)];
      } catch (error) {
        console.error(`Could not load deck "${dto.name}"; skipping it.`, error);
        return [];
      }
    });
  }

  async get(id: UUID): Promise<DeckInstance | null> {
    const decks = this.read();
    const dto = Object.hasOwn(decks, id) ? decks[id] : null;
    return dto ? DeckInstance.fromDto(dto) : null;
  }

  async save(deck: DeckInstance): Promise<void> {
    this.write({ ...this.read(), [deck.id]: deck.toDto() });
  }

  async delete(id: UUID): Promise<void> {
    const decks = this.read();
    delete decks[id];
    this.write(decks);
  }

  private read(): StoredDeckDtos {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return {};
    let value: unknown;
    try {
      value = JSON.parse(raw);
    } catch {
      throw new Error(
        "Saved decks contain invalid JSON. The stored data has been left unchanged.",
      );
    }
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      throw new Error(
        "Saved decks must be an object. The stored data has been left unchanged.",
      );
    }
    return value as StoredDeckDtos;
  }

  private write(decks: StoredDeckDtos): void {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(decks));
  }
}
