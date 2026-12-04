/** The most a concept answer can score: grades are shown as "n/5". */
export const MAX_CONCEPT_SCORE = 5;

/**
 * Turns the model's output in [0, 1] into a 1–5 score: `ceil(output × 5)`,
 * with 1 as the floor since there is no 0/5.
 */
export function scoreToStars(output: number): number {
  if (!Number.isFinite(output)) return 1;
  const stars = Math.ceil(output * MAX_CONCEPT_SCORE);
  return Math.min(MAX_CONCEPT_SCORE, Math.max(1, stars));
}
