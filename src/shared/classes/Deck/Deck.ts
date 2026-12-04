import { type FlashcardDto } from "@/shared/types/Card/FlashcardDto";
import { UUID } from "../../types/UUID";
import type { StorageLocation } from "../../types/StorageLocation";
import { Flashcard } from "@/shared/types/Card/Flashcard";
import type { CustomCardPackage } from "../CustomCard/CustomCardPackage";

/**
 * Shape of a deck. `C` is the card type: {@link Flashcard} instances by default,
 * or {@link FlashcardDto} for the DTO.
 */
export interface Deck<C extends Flashcard | FlashcardDto = Flashcard> {
  id: UUID;
  name: string;
  belongs_to: UUID | null;
  storage: StorageLocation;
  cards: C[];
  created_at: number;
  updated_at: number;
  /** Implementation files for the custom card types used by this deck. */
  customCards?: CustomCardPackage[];
}
export type DeckChanges = Partial<Pick<Deck, "name" | "cards" | "storage">>;
