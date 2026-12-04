import { DeckInstance, type DeckDto } from "@/shared/classes";
import type { DeckRepository } from "./DeckRepository";
import { StorageLocation } from "@/shared/types/StorageLocation";
import { type UUID } from "@/shared/types/UUID";

const STORAGE_KEY = "quizlet-bb.decks";

type StoredDeckDtos = Record<UUID, DeckDto>;

export class LocalStorageDeckRepository implements DeckRepository {
  readonly location = StorageLocation.Local;

  async list(): Promise<DeckInstance[]> {
    return Object.values(this.read()).map(DeckInstance.fromDto);
  }

  async get(id: UUID): Promise<DeckInstance | null> {
    const dto = this.read()[id];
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
    if (!raw) return {};
    try {
      return JSON.parse(raw) as StoredDeckDtos;
    } catch (error) {
      console.error("Could not parse saved decks; ignoring them.", error);
      return {};
    }
  }

  private write(decks: StoredDeckDtos): void {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(decks));
  }
}
