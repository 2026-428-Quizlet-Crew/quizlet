import { newId, UUID } from "@/shared/types/UUID";
import type { StorageLocation } from "@/shared/types/StorageLocation";
import { Flashcard } from "@/shared/types/Card/Flashcard";
import { cardTypes } from "@/shared/classes/Cards/CardTypes";
import { upgradeIfLegacy } from "@/shared/classes/Cards/legacyCard";
import { Deck, DeckChanges } from "@/shared/classes/Deck/Deck";
import type { FlashcardDto } from "@/shared/types/Card/FlashcardDto";

/** Data transfer object for a {@link Deck}: what gets stored or sent to the backend. */
export type DeckDto = Deck<FlashcardDto>;

export class DeckInstance implements Deck {
  readonly id: UUID;
  readonly name: string;
  readonly belongs_to: UUID | null;
  readonly storage: StorageLocation;
  readonly cards: Flashcard[];
  readonly created_at: number;
  readonly updated_at: number;

  constructor(deck: Deck) {
    this.id = deck.id;
    this.name = deck.name;
    this.belongs_to = deck.belongs_to;
    this.storage = deck.storage;
    this.cards = deck.cards;
    this.created_at = deck.created_at;
    this.updated_at = deck.updated_at;
  }

  static create(
    deck: Pick<Deck, "name" | "cards" | "belongs_to" | "storage">,
  ): DeckInstance {
    const now = Date.now();
    return new DeckInstance({
      ...deck,
      id: newId(),
      created_at: now,
      updated_at: now,
    });
  }

  static fromDto(dto: DeckDto): DeckInstance {
    return new DeckInstance({
      ...dto,
      cards: dto.cards.map((stored) => {
        const card = upgradeIfLegacy(stored);
        const type = cardTypes[card.cardType];
        if (!type) {
          throw new Error(
            `Deck "${dto.name}" has a card of unknown type "${String(card.cardType)}"`,
          );
        }
        return type.fromDto(card);
      }),
    });
  }

  /** Returns a copy with the given changes applied and `updated_at` bumped. */
  update(changes: DeckChanges): DeckInstance {
    return new DeckInstance({ ...this, ...changes, updated_at: Date.now() });
  }

  toDto(): DeckDto {
    return { ...this, cards: this.cards.map((card) => card.toDto()) };
  }

  /** Called by `JSON.stringify`, so stringifying a deck always yields its DTO. */
  toJSON(): DeckDto {
    return this.toDto();
  }
}
