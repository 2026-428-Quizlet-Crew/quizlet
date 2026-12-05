import type { DeckInstance } from "@/shared/classes/Deck/DeckInstance";
import type { Flashcard } from "@/shared/types/Card/Flashcard";
import type { FlashcardDto } from "@/shared/types/Card/FlashcardDto";
import { getCardTypeDefinition } from "@/shared/classes/Cards/CardTypes";

/** Plain-data editor state, converted to Flashcard instances for rendering and saving. */
export interface DeckDraft {
  name: string;
  cards: FlashcardDto[];
}

export const emptyCardDto = async (
  type = "definition",
): Promise<FlashcardDto> => getCardTypeDefinition(type).createEmpty();

export const DeckDraft = {
  async empty(): Promise<DeckDraft> {
    return { name: "", cards: [await emptyCardDto()] };
  },

  fromDeck(deck: DeckInstance): DeckDraft {
    // A card may return nested JSON shared with its instance. The editor owns a copy.
    return {
      name: deck.name,
      cards: JSON.parse(JSON.stringify(deck.cards.map((card) => card.toDto()))),
    };
  },

  async changeType(card: FlashcardDto, type: string): Promise<FlashcardDto> {
    if (type === card.cardType) return card;
    const empty = await emptyCardDto(type);
    // These built-ins share a schema. A generic conversion hook does not exist yet.
    const textTypes = ["definition", "concept"];
    if (
      textTypes.includes(card.cardType) &&
      textTypes.includes(type) &&
      typeof card.question === "string" &&
      typeof card.answer === "string"
    ) {
      return {
        ...empty,
        id: card.id,
        question: card.question,
        answer: card.answer,
      };
    }
    return { ...empty, id: card.id };
  },

  toCards(draft: DeckDraft): Flashcard[] {
    return draft.cards.map((card) =>
      getCardTypeDefinition(card.cardType).fromDto(card),
    );
  },

  async validate(
    draft: DeckDraft,
    cards: Flashcard[] = DeckDraft.toCards(draft),
  ): Promise<string[]> {
    const errors: string[] = [];
    if (!draft.name.trim()) errors.push("Give the deck a name.");
    if (cards.length === 0) errors.push("Add at least one card.");
    const issues = await Promise.all(cards.map((card) => card.validate()));
    issues.forEach((problems, index) => {
      errors.push(
        ...problems.map(
          (issue) => `Card ${index + 1} (${issue.field}): ${issue.message}`,
        ),
      );
    });
    return errors;
  },
};
