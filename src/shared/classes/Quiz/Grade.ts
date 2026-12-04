import type { Json } from "@/shared/types/Json";
import type { GradeResult } from "@/shared/types/Card/GradeResult";

export type StarRating = 1 | 2 | 3 | 4 | 5;

export const STAR_RATINGS: readonly StarRating[] = [1, 2, 3, 4, 5];

/** How well a quiz answer went: right/wrong, or self-graded stars. */
export type Grade =
  { kind: "correct"; correct: boolean } | { kind: "stars"; stars: StarRating };

/** A submitted response and the effective result, including runner overrides. */
export interface CardResponse {
  response: Json;
  result: GradeResult;
  stars: StarRating | null;
}
