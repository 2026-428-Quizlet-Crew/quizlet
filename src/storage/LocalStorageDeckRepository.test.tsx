import { LocalStorageDeckRepository } from "./LocalStorageDeckRepository";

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
