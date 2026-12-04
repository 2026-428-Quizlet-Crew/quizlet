import { DeckInstance, QuizAttempt } from "@/shared/classes";
import { DefinitionFlashcard } from "../Cards/DefinitionCard/DefinitionFlashcard";
import { ConceptFlashcard } from "../Cards/ConceptCard/ConceptFlashcard";
import type { Flashcard } from "@/shared/types/Card/Flashcard";
import { StorageLocation } from "@/shared/types/StorageLocation";

const definition = () =>
  new DefinitionFlashcard(
    "definition",
    "Powerhouse of the cell",
    "Mitochondria",
  );
const concept = () =>
  new ConceptFlashcard(
    "concept",
    "Why is the sky blue?",
    "Rayleigh scattering",
  );
const deckOf = (...cards: Flashcard[]) =>
  DeckInstance.create({
    name: "Biology",
    cards,
    belongs_to: null,
    storage: StorageLocation.Local,
  });

describe("QuizAttempt", () => {
  test("preserves the function-card exclusion without a grader registry", () => {
    const first = definition();
    const second = concept();
    const fn = new DefinitionFlashcard("function", "x + 1", "3");
    expect(QuizAttempt.start(deckOf(first, fn, second)).cards).toEqual([
      first,
      second,
    ]);
  });

  test("delegates definition grading and keeps the original response", async () => {
    const card = definition();
    const grade = jest.spyOn(card, "grade");
    const start = QuizAttempt.start(deckOf(card));
    const answered = await start.submit("  mitoCHONDRIA \n");
    expect(grade).toHaveBeenCalledWith("  mitoCHONDRIA \n");
    expect(answered.currentResponse).toEqual({
      response: "  mitoCHONDRIA \n",
      result: { correct: true, score: 100 },
      stars: null,
    });
    expect(start.currentResponse).toBeNull();
    expect(answered.hasNext).toBe(true);
  });

  test("preserves definition overrides and ignores inappropriate grades", async () => {
    const answered = await QuizAttempt.start(deckOf(definition())).submit(
      "ribosome",
    );
    expect(answered.grade({ kind: "stars", stars: 5 })).toBe(answered);
    expect(
      answered.grade({ kind: "correct", correct: true }).currentResponse
        ?.result,
    ).toEqual({ correct: true, score: 100 });
  });

  test("does not skip unanswered or self-ungraded concept cards", async () => {
    const first = concept();
    const second = definition();
    const start = QuizAttempt.start(deckOf(first, second));
    expect(start.next()).toBe(start);
    const grade = jest.spyOn(first, "grade");
    const answered = await start.submit("light scatters");
    expect(grade).toHaveBeenCalledWith("light scatters");
    expect(answered.revealed).toBe(true);
    expect(answered.hasNext).toBe(false);
    expect(answered.next()).toBe(answered);
    expect(answered.grade({ kind: "correct", correct: true })).toBe(answered);
    expect(answered.grade({ kind: "stars", stars: 4 }).next().current).toBe(
      second,
    );
  });

  test("keeps previous answers and permits regrading without resubmission", async () => {
    const card = concept();
    const answered = await QuizAttempt.start(deckOf(card, definition())).submit(
      "scattering",
    );
    const back = answered.grade({ kind: "stars", stars: 4 }).next().previous();
    expect(back.current).toBe(card);
    expect(await back.submit("another answer")).toBe(back);
    expect(
      back.grade({ kind: "stars", stars: 2 }).currentResponse?.result.correct,
    ).toBe(false);
  });

  test("summarizes built-ins and missed cards using effective results", async () => {
    const first = definition();
    const wrong = definition();
    const strong = concept();
    const weak = concept();
    let attempt = QuizAttempt.start(deckOf(first, wrong, strong, weak));
    attempt = (await attempt.submit("mitochondria")).next();
    attempt = (await attempt.submit("ribosome")).next();
    attempt = (await attempt.submit("scattering"))
      .grade({ kind: "stars", stars: 3 })
      .next();
    attempt = (await attempt.submit("no idea"))
      .grade({ kind: "stars", stars: 2 })
      .next();
    expect(attempt.isFinished).toBe(true);
    expect(attempt.results).toMatchObject({
      correct: 2,
      total: 4,
      definitions: { correct: 1, total: 2 },
      concepts: { averageStars: 2.5, total: 2 },
    });
    expect(attempt.results.missed.map(({ card }) => card)).toEqual([
      wrong,
      weak,
    ]);
    expect(attempt.restart().responses.size).toBe(0);
  });

  test("accepts JSON responses for other types and counts their results", async () => {
    const card: Flashcard = {
      ...definition(),
      cardType: "select-all",
      response: undefined,
      renderEdit: () => null,
      renderStudyFront: () => null,
      renderStudyBack: () => null,
      renderQuizFront: () => null,
      renderQuizBack: () => null,
      emptyResponse: async () => ({ selected: [] }),
      grade: jest.fn(async () => ({ score: 1, correct: true })),
      validate: async () => [],
      toDto: () => definition().toDto(),
    };
    const response = { selected: [false, 0] };
    const attempt = await QuizAttempt.start(deckOf(card)).submit(response);
    expect(card.grade).toHaveBeenCalledWith(response);
    expect(attempt.currentResponse?.response).toEqual(response);
    expect(attempt.hasNext).toBe(true);
    expect(attempt.results).toMatchObject({ correct: 1, total: 1, missed: [] });
  });

  test("a grading rejection leaves the attempt unanswered and retryable", async () => {
    const card = definition();
    jest.spyOn(card, "grade").mockRejectedValueOnce(new Error("Offline"));
    const attempt = QuizAttempt.start(deckOf(card));
    await expect(attempt.submit("mitochondria")).rejects.toThrow("Offline");
    expect(attempt.revealed).toBe(false);
    expect((await attempt.submit("mitochondria")).hasNext).toBe(true);
  });
});
