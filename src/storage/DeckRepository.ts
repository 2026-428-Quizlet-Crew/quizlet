import type { DeckInstance } from "@/shared/classes";
import type { StorageLocation } from "@/shared/types/StorageLocation";
import type { UUID } from "@/shared/types/UUID";

/** A place decks can be persisted. Async so network-backed stores fit the same shape. */
export interface DeckRepository {
  readonly location: StorageLocation;
  list(): Promise<DeckInstance[]>;
  get(id: UUID): Promise<DeckInstance | null>;
  save(deck: DeckInstance): Promise<void>;
  delete(id: UUID): Promise<void>;
}
