import { JsonDeckFormat } from "./JsonDeckFormat";
import { DeckInstance } from "../Deck/DeckInstance";
import { DefinitionFlashcard } from "../Cards/DefinitionCard/DefinitionFlashcard";
import { ConceptFlashcard } from "../Cards/ConceptCard/ConceptFlashcard";
import { cardTypes } from "../Cards/CardTypes";
import { StorageLocation } from "@/shared/types/StorageLocation";

const format = new JsonDeckFormat();
const placement = {
  storage: StorageLocation.Local,
  belongs_to: "current-user",
};
const card = () => ({
  id: "original-card",
  cardType: "definition",
  version: "1.0",
  question: "Question",
  answer: "Answer",
});
const file = (cards: unknown[]) =>
  JSON.stringify({ version: 1, decks: [{ name: "Imported", cards }] });

test("round-trips both built-ins with fresh identities and caller-owned placement", async () => {
  const deck = DeckInstance.create({
    name: "Biology",
    cards: [
      new DefinitionFlashcard("definition", "Q", "A"),
      new ConceptFlashcard("concept", "Why?", "Because"),
    ],
    storage: StorageLocation.Cloud,
    belongs_to: "previous-user",
  });
  const result = format.parse(format.serialize([deck.toDto()]), placement);
  expect(result.errors).toEqual([]);
  const imported = DeckInstance.fromDto(result.decks[0]);
  expect(imported.id).not.toBe(deck.id);
  expect(imported.belongs_to).toBe(placement.belongs_to);
  expect(imported.storage).toBe(placement.storage);
  expect(imported.cards[0]).toBeInstanceOf(DefinitionFlashcard);
  expect(imported.cards[1]).toBeInstanceOf(ConceptFlashcard);
  expect(imported.cards.map((value) => [value.question, value.answer])).toEqual(
    [
      ["Q", "A"],
      ["Why?", "Because"],
    ],
  );
  expect(imported.cards[0].id).not.toBe(deck.cards[0].id);
  expect(await imported.cards[0].grade("a")).toEqual({
    correct: true,
    score: 100,
  });
});

test("imports legacy version-1 exports using the same conversion as saved decks", () => {
  const result = format.parse(
    file([
      {
        type: "definition",
        question: { format: "plain", source: "Q" },
        answer: { format: "plain", source: "A" },
      },
    ]),
    placement,
  );
  expect(result.errors).toEqual([]);
  expect(result.decks[0].cards[0]).toMatchObject({
    cardType: "definition",
    version: "1.0",
    question: "Q",
    answer: "A",
  });
});

test("duplicate input ids and repeated imports produce independent card identities", () => {
  const text = file([card(), card()]);
  const first = format.parse(text, placement);
  const second = format.parse(text, placement);
  const ids = [...first.decks[0].cards, ...second.decks[0].cards].map(
    (value) => value.id,
  );
  expect(new Set(ids).size).toBe(4);
  expect(ids).not.toContain("original-card");
});

test.each(["missing", "toString", "constructor", "__proto__"])(
  "reports unsupported type %s without throwing",
  (cardType) => {
    const result = format.parse(file([{ ...card(), cardType }]), placement);
    expect(result.decks).toEqual([]);
    expect(result.errors.join(" ")).toContain(
      `unsupported card type "${cardType}"`,
    );
  },
);

test.each([
  null,
  {},
  { ...card(), version: "99" },
  { ...card(), answer: "" },
  { ...card(), question: [] },
])("rejects malformed cards without returning null cards: %j", (value) => {
  const result = format.parse(file([value]), placement);
  expect(result.decks).toEqual([]);
  expect(result.errors.length).toBeGreaterThan(0);
});

test("a validator returning null without diagnostics still rejects the deck", () => {
  const spy = jest
    .spyOn(cardTypes.definition, "validateCardData")
    .mockReturnValueOnce(null);
  try {
    const result = format.parse(file([card()]), placement);
    expect(result.decks).toEqual([]);
    expect(result.errors).toEqual([
      "Deck 1, card 1 contains invalid card data.",
    ]);
  } finally {
    spy.mockRestore();
  }
});

test("a failing card validator does not prevent other decks being imported", () => {
  const spy = jest
    .spyOn(cardTypes.definition, "validateCardData")
    .mockImplementationOnce(() => {
      throw new Error("Validator failed");
    });
  try {
    const result = format.parse(
      JSON.stringify({
        version: 1,
        decks: [
          { name: "Bad", cards: [card()] },
          { name: "Good", cards: [card()] },
        ],
      }),
      placement,
    );
    expect(result.decks.map((deck) => deck.name)).toEqual(["Good"]);
    expect(result.errors).toEqual(["Validator failed"]);
  } finally {
    spy.mockRestore();
  }
});

test.each([
  "{",
  "null",
  "[]",
  '{"version":99,"decks":[]}',
  '{"version":1,"decks":null}',
])("reports malformed files: %s", (text) => {
  const result = format.parse(text, placement);
  expect(result.decks).toEqual([]);
  expect(result.errors.length).toBeGreaterThan(0);
});
