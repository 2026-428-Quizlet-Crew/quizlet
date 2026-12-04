import { LocalStorageDeckRepository } from "./LocalStorageDeckRepository";
import { DefinitionFlashcard } from "@/shared/classes/Cards/DefinitionCard/DefinitionFlashcard";
import { ConceptFlashcard } from "@/shared/classes/Cards/ConceptCard/ConceptFlashcard";

const key = "quizlet-bb.decks";
const metadata = {
  id: "deck-1",
  name: "Saved biology",
  belongs_to: "owner-1",
  storage: "local",
  created_at: 100,
  updated_at: 200,
};
const legacyCard = (type = "definition") => ({
  id: `card-${type}`,
  type,
  question: { format: "plain", source: "  Question\nwith lines  " },
  answer: { format: "plain", source: "Answer" },
});
const modernCard = () => ({
  id: "modern-card",
  cardType: "definition",
  version: "1.0",
  question: "Powerhouse of the cell",
  answer: "Mitochondria",
});
const store = (cards: unknown[]) => {
  const raw = JSON.stringify({ [metadata.id]: { ...metadata, cards } });
  localStorage.setItem(key, raw);
  return raw;
};

beforeEach(() => localStorage.clear());

describe("LocalStorageDeckRepository hydration", () => {
  test.each(["{", "", "null", "[]", "42"])(
    "rejects corrupt collections without overwriting saved data: %j",
    async (raw) => {
      localStorage.setItem(key, raw);
      const repository = new LocalStorageDeckRepository();
      await expect(repository.list()).rejects.toThrow(
        "stored data has been left unchanged",
      );
      const { DeckInstance } =
        await import("@/shared/classes/Deck/DeckInstance");
      const deck = DeckInstance.fromDto({
        ...metadata,
        storage: "local",
        cards: [modernCard()],
      });
      await expect(repository.save(deck)).rejects.toThrow(
        "stored data has been left unchanged",
      );
      await expect(repository.delete(metadata.id)).rejects.toThrow(
        "stored data has been left unchanged",
      );
      expect(localStorage.getItem(key)).toBe(raw);
    },
  );

  test("inherited object keys are not treated as saved decks", async () => {
    expect(await new LocalStorageDeckRepository().get("toString")).toBeNull();
  });

  test("loads both legacy built-ins and current cards without rewriting storage", async () => {
    const raw = store([legacyCard(), legacyCard("concept"), modernCard()]);
    const repository = new LocalStorageDeckRepository();
    const [listed] = await repository.list();
    const loaded = await repository.get(metadata.id);

    expect(listed.cards[0]).toBeInstanceOf(DefinitionFlashcard);
    expect(listed.cards[1]).toBeInstanceOf(ConceptFlashcard);
    expect(loaded?.toDto()).toEqual({
      ...metadata,
      cards: [
        {
          id: "card-definition",
          cardType: "definition",
          version: "1.0",
          question: "  Question\nwith lines  ",
          answer: "Answer",
        },
        {
          id: "card-concept",
          cardType: "concept",
          version: "1.0",
          question: "  Question\nwith lines  ",
          answer: "Answer",
        },
        modernCard(),
      ],
    });
    expect(await listed.cards[2].grade("  MITOCHONDRIA\n")).toEqual({
      correct: true,
      score: 100,
    });
    expect(localStorage.getItem(key)).toBe(raw);
  });

  test("saving a loaded legacy deck writes the new shape and preserves other decks", async () => {
    store([legacyCard()]);
    const unrelated = {
      ...metadata,
      id: "unrelated",
      cards: [legacyCard("concept")],
    };
    const saved = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(key, JSON.stringify({ ...saved, unrelated }));
    const repository = new LocalStorageDeckRepository();
    const deck = await repository.get(metadata.id);
    if (!deck) throw new Error("Expected saved deck");
    await repository.save(deck);

    expect(JSON.parse(localStorage.getItem(key)!)).toEqual({
      [metadata.id]: deck.toDto(),
      unrelated,
    });
    expect((await repository.get(metadata.id))?.toDto()).toEqual(deck.toDto());
  });

  test.each([
    "uninstalled-custom-type",
    "function",
    "toString",
    "constructor",
    "__proto__",
  ])(
    "reports an unsupported type %s and preserves the original data",
    async (cardType) => {
      const raw = store([{ ...modernCard(), cardType }]);
      const repository = new LocalStorageDeckRepository();
      const error = jest.spyOn(console, "error").mockImplementation(() => {});
      await expect(repository.list()).resolves.toEqual([]);
      expect(error).toHaveBeenCalledWith(
        'Could not load deck "Saved biology"; skipping it.',
        expect.objectContaining({
          message: `Deck "Saved biology", card 1 uses unsupported card type "${cardType}".`,
        }),
      );
      error.mockRestore();
      await expect(repository.get(metadata.id)).rejects.toThrow(
        "unsupported card type",
      );
      expect(localStorage.getItem(key)).toBe(raw);
    },
  );

  test.each([
    [null, "not a card object"],
    [{ id: "card-1" }, "does not declare a card type"],
    [{ ...modernCard(), cardType: null }, "does not declare a card type"],
    [{ ...modernCard(), version: "99" }, "unsupported version"],
    [{ ...modernCard(), question: false }, "text question and answer"],
    [{ ...legacyCard(), answer: {} }, "invalid legacy answer"],
    [
      {
        ...legacyCard(),
        question: { format: "markdown", source: "**Question**" },
      },
      "cannot be converted",
    ],
  ])(
    "rejects malformed or incompatible card data without modifying it: %j",
    async (card, message) => {
      const raw = store([card]);
      await expect(
        new LocalStorageDeckRepository().get(metadata.id),
      ).rejects.toThrow(message);
      expect(localStorage.getItem(key)).toBe(raw);
    },
  );
});

const STORAGE_KEY = "quizlet-bb.decks";

const deck = (id: string, name: string, cards: unknown[]) => ({
  id,
  name,
  belongs_to: null,
  storage: "local",
  cards,
  created_at: 1,
  updated_at: 1,
});

describe("LocalStorageDeckRepository", () => {
  beforeEach(() => window.localStorage.clear());

  test("lists the decks it can load and skips one it can't", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        good: deck("good", "Old but fine", [
          {
            id: "c1",
            type: "definition",
            question: { format: "plain", source: "Q" },
            answer: { format: "plain", source: "A" },
          },
        ]),
        bad: deck("bad", "Broken", [{ id: "c2", cardType: "hologram" }]),
      }),
    );

    const decks = await new LocalStorageDeckRepository().list();

    expect(decks.map((d) => d.name)).toEqual(["Old but fine"]);
    expect(error).toHaveBeenCalledWith(
      'Could not load deck "Broken"; skipping it.',
      expect.any(Error),
    );
  });
});
