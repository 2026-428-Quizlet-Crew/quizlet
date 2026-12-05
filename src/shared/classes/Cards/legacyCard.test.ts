import { DeckInstance, type DeckDto } from "@/shared/classes";
import { parseDeckDto } from "@/shared/classes/DeckFile/parseDeckDto";
import { StorageLocation } from "@/shared/types/StorageLocation";
import { DefinitionFlashcard } from "./DefinitionCard/DefinitionFlashcard";
import { ConceptFlashcard } from "./ConceptCard/ConceptFlashcard";
import { isLegacyCard, upgradeIfLegacy } from "./legacyCard";

// The shape the app saved before the card-type registry.
const legacy = (type: string) => ({
  id: `old-${type}`,
  type,
  question: { format: "plain", source: "Powerhouse of the cell" },
  answer: { format: "plain", source: "Mitochondria" },
});

const deckOf = (cards: unknown[]): DeckDto => ({
  id: "deck-1",
  name: "Old deck",
  belongs_to: null,
  storage: StorageLocation.Local,
  cards: cards as DeckDto["cards"],
  created_at: 1,
  updated_at: 1,
});

describe("legacy cards", () => {
  test.each(["definition", "concept"])(
    "upgrades an old %s card retaining its type with the same text",
    (type) => {
      expect(upgradeIfLegacy(legacy(type))).toEqual({
        id: `old-${type}`,
        cardType: type,
        version: "1.0",
        question: "Powerhouse of the cell",
        answer: "Mitochondria",
      });
    },
  );

  test("rejects legacy cards without an id or with unsupported types", () => {
    const { id, ...withoutId } = legacy("definition");
    expect(id).toBeTruthy();
    expect(() => upgradeIfLegacy(withoutId)).toThrow("needs an id");
    expect(() => upgradeIfLegacy(legacy("function"))).toThrow(
      "unsupported card type",
    );
  });

  test("leaves current cards alone", () => {
    const current = new ConceptFlashcard("concept", "Q", "A").toDto();

    expect(isLegacyCard(current)).toBe(false);
    expect(upgradeIfLegacy(current)).toBe(current);
  });

  test("decks saved with old cards keep their types", () => {
    const deck = DeckInstance.fromDto(
      deckOf([legacy("definition"), legacy("concept")]),
    );

    expect(deck.cards).toHaveLength(2);
    expect(deck.cards[0]).toBeInstanceOf(DefinitionFlashcard);
    expect(deck.cards[1]).toBeInstanceOf(ConceptFlashcard);
    expect(deck.cards[0].answer).toBe("Mitochondria");
  });

  test("a card of an unknown type fails with a clear error", () => {
    const dto = deckOf([{ id: "x", cardType: "hologram", version: "1" }]);

    expect(() => DeckInstance.fromDto(dto)).toThrow(
      'Deck "Old deck", card 1 uses unsupported card type "hologram".',
    );
  });

  test("imports a file exported in the old format", () => {
    const { deck, errors } = parseDeckDto(
      { name: "Old export", cards: [legacy("definition")] },
      "Deck 1",
      { storage: StorageLocation.Local, belongs_to: null },
    );

    expect(errors).toEqual([]);
    expect(deck?.cards).toEqual([
      expect.objectContaining({
        cardType: "definition",
        answer: "Mitochondria",
      }),
    ]);
  });
});
