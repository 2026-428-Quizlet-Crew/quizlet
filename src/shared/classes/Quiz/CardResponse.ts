import type { Json } from "@/shared/types/Json";
import type { GradeResult } from "@/shared/types/Card/GradeResult";

/** What the student answered for a card, and how it was graded. */
export interface CardResponse {
  response: Json;
  /** `null` while the card is still grading it (or grading failed). */
  result: GradeResult | null;
  /** The student changed the grade the card gave. */
  overridden: boolean;
  /** Set when the card couldn't grade it; the student grades it instead. */
  gradingError?: string;
}

/** Points earned, counting a result without `maxScore` as 1 if correct. */
export const pointsOf = (result: GradeResult): number =>
  result.maxScore !== undefined ? result.score : result.correct ? 1 : 0;

export const maxPointsOf = (result: GradeResult): number =>
  result.maxScore ?? 1;

/** The result with a new score; more than half the points counts as correct. */
export const withScore = (result: GradeResult, score: number): GradeResult => ({
  ...result,
  score,
  correct: score / maxPointsOf(result) > 0.5,
});

/** A right/wrong result, for cards without a points scale. */
export const withCorrect = (
  result: GradeResult | null,
  correct: boolean,
): GradeResult => ({ ...result, correct, score: correct ? 1 : 0 });
