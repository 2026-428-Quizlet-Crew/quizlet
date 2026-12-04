import {
  DeckInstance,
  QuizAttempt,
  withCorrect,
  withScore,
} from "@/shared/classes";
import { ConceptFlashcard } from "@/shared/classes/Cards/ConceptCard/ConceptFlashcard";
import type { GradeResult } from "@/shared/types/Card/GradeResult";
import { StorageLocation } from "@/shared/types/StorageLocation";

const concept = (question: string, answer: string) =>
  new ConceptFlashcard("concept", question, answer);

const sky = concept("Why is the sky blue?", "Rayleigh scattering");
const entropy = concept("Explain entropy", "Disorder");

const deckOf = (...cards: ConceptFlashcard[]) =>
  DeckInstance.create({
    name: "Science",
    cards,
    belongs_to: null,
    storage: StorageLocation.Local,
  });

const stars = (score: number): GradeResult => ({
  score,
  maxScore: 5,
  correct: score >= 3,
});

describe("QuizAttempt", () => {
  test("submitting records the answer, waiting on the card's grade", () => {
    const attempt = QuizAttempt.start(deckOf(sky)).submit("light scatters");

    expect(attempt.revealed).toBe(true);
    expect(attempt.currentResponse).toEqual({
      response: "light scatters",
      result: null,
      overridden: false,
    });
    expect(attempt.hasNext).toBe(false);
  });

  test("applies the card's grade to the answer it was for", () => {
    const attempt = QuizAttempt.start(deckOf(sky))
      .submit("light scatters")
      .applyResult(sky.id, "light scatters", stars(3));

    expect(attempt.currentResponse?.result).toEqual(stars(3));
    expect(attempt.currentResponse?.overridden).toBe(false);
    expect(attempt.hasNext).toBe(true);
  });

  test("applies a late grade to its card after moving on", () => {
    const attempt = QuizAttempt.start(deckOf(sky, entropy))
      .submit("light scatters")
      .applyResult(sky.id, "light scatters", stars(4))
      .next()
      .submit("chaos")
      .previous()
      .applyResult(entropy.id, "chaos", stars(2));

    expect(attempt.current).toBe(sky);
    expect(attempt.responses.get(entropy.id)?.result).toEqual(stars(2));
  });

  test("ignores a grade for a stale or already-graded answer", () => {
    const graded = QuizAttempt.start(deckOf(sky))
      .submit("light scatters")
      .applyResult(sky.id, "light scatters", stars(4));

    expect(graded.applyResult(sky.id, "light scatters", stars(1))).toBe(graded);
    expect(graded.applyResult(sky.id, "something else", stars(1))).toBe(graded);
    const restarted = graded.restart();
    expect(restarted.applyResult(sky.id, "light scatters", stars(1))).toBe(
      restarted,
    );
  });

  test("lets the student change the suggested score", () => {
    const attempt = QuizAttempt.start(deckOf(sky))
      .submit("light scatters")
      .applyResult(sky.id, "light scatters", stars(2));
    const changed = attempt.override(withScore(stars(2), 4));

    expect(changed.currentResponse).toEqual({
      response: "light scatters",
      result: { score: 4, maxScore: 5, correct: true },
      overridden: true,
    });
  });

  test("can't be graded by the student while the card is still grading", () => {
    const attempt = QuizAttempt.start(deckOf(sky)).submit("light scatters");

    expect(attempt.override(stars(5))).toBe(attempt);
  });

  test("lets the student grade it when automatic grading fails", () => {
    const failed = QuizAttempt.start(deckOf(sky))
      .submit("light scatters")
      .gradingFailed(sky.id, "light scatters", "offline");

    expect(failed.currentResponse?.gradingError).toBe("offline");
    expect(failed.hasNext).toBe(false);

    const graded = failed.override(withCorrect(null, true));
    expect(graded.currentResponse).toEqual({
      response: "light scatters",
      result: { score: 1, correct: true },
      overridden: true,
    });
    expect(graded.hasNext).toBe(true);
  });

  test("keeps answers when going back", () => {
    const back = QuizAttempt.start(deckOf(sky, entropy))
      .submit("light scatters")
      .applyResult(sky.id, "light scatters", stars(4))
      .next()
      .previous();

    expect(back.current).toBe(sky);
    expect(back.revealed).toBe(true);
    expect(back.submit("something else").currentResponse?.response).toBe(
      "light scatters",
    );
  });

  test("totals the final scores, using the student's changes, and lists missed cards", () => {
    let attempt = QuizAttempt.start(deckOf(sky, entropy))
      .submit("scattering")
      .applyResult(sky.id, "scattering", stars(2))
      .override(withScore(stars(2), 5))
      .next()
      .submit("no idea")
      .applyResult(entropy.id, "no idea", stars(1));
    attempt = attempt.next();

    expect(attempt.isFinished).toBe(true);
    expect(attempt.results).toEqual({
      correct: 1,
      total: 2,
      points: 6,
      maxPoints: 10,
      missed: [
        {
          card: entropy,
          response: {
            response: "no idea",
            result: stars(1),
            overridden: false,
          },
          result: stars(1),
        },
      ],
    });
  });

  test("restart clears every answer", () => {
    const attempt = QuizAttempt.start(deckOf(sky)).submit("x").restart();

    expect(attempt.index).toBe(0);
    expect(attempt.responses.size).toBe(0);
  });
});
