/** How a quiz response went, as decided by the card's `grade`. */
export type GradeResult = {
  score: number;
  correct: boolean;
  /**
   * When set, `score` is out of this many points (e.g. 3 of 5) and the student
   * can change it. Without it, only `correct` counts.
   */
  maxScore?: number;
  feedback?: string;
  parts?: { correct: boolean; expected?: string }[];
};
