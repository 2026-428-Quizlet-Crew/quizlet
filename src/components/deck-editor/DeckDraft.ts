import {
  cardTypes,
  type DeckInstance,
  type Flashcard,
  type FlashcardDto,
} from "@/shared/classes";
import type { CardTypeId } from "@/shared/types/Card/FlashcardDto";

/** The type a new card starts as: the first registered one. */
export const DEFAULT_CARD_TYPE: CardTypeId = Object.keys(cardTypes)[0];

/**
 * Editable, plain-data form of a deck. The editor works on this and only
 * converts to {@link Flashcard} instances when saving.
 */
export interface DeckDraft {
  name: string;
  cards: FlashcardDto[];
}

export const emptyCardDto = (
  type: CardTypeId = DEFAULT_CARD_TYPE,
): Promise<FlashcardDto> => cardTypes[type].createEmpty();

export const DeckDraft = {
  empty(): DeckDraft {
    return { name: "", cards: [] };
  },

  fromDeck(deck: DeckInstance): DeckDraft {
    return { name: deck.name, cards: deck.cards.map((card) => card.toDto()) };
  },

  toCards(draft: DeckDraft): Flashcard[] {
    return draft.cards.map((dto) => cardTypes[dto.cardType].fromDto(dto));
  },

  /** Returns a list of problems; empty when the draft can be saved. */
  async validate(draft: DeckDraft): Promise<string[]> {
    const errors: string[] = [];
    if (!draft.name.trim()) errors.push("Give the deck a name.");
    if (draft.cards.length === 0) errors.push("Add at least one card.");
    const issues = await Promise.all(
      DeckDraft.toCards(draft).map((card) => card.validate()),
    );
    issues.forEach((cardIssues, i) => {
      for (const issue of cardIssues) {
        errors.push(`Card ${i + 1}: ${issue.message}`);
      }
    });
    return errors;
  },
};
