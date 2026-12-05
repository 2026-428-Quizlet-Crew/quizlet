"use client";

import {
  type CardResponse,
  type GradeResult,
  withCorrect,
  withScore,
} from "@/shared/classes";
import { CorrectnessGrade } from "./CorrectnessGrade";
import { StarGrade } from "./StarGrade";

interface GradeControlsProps {
  entry: CardResponse;
  onChange: (result: GradeResult) => void;
}

/**
 * The grade for an answered card, which the student can change: stars for a
 * score out of `maxScore` (e.g. "Suggested: 3/5"), otherwise Yes/No.
 */
export const GradeControls = ({ entry, onChange }: GradeControlsProps) => {
  const { result, gradingError, overridden } = entry;

  if (!result && !gradingError) {
    return (
      <p role="status" className="text-sm text-slate-600">
        Grading…
      </p>
    );
  }

  if (result?.maxScore !== undefined) {
    return (
      <StarGrade
        stars={result.score}
        max={result.maxScore}
        label={
          overridden
            ? `Your score: ${result.score}/${result.maxScore}`
            : `Suggested: ${result.score}/${result.maxScore}. Click to change`
        }
        onChange={(score) => onChange(withScore(result, score))}
      />
    );
  }

  return (
    <div className="flex flex-col items-center gap-1">
      {gradingError && !result && (
        <p role="alert" className="text-xs text-slate-500">
          Couldn&apos;t grade this automatically. Grade it yourself.
        </p>
      )}
      <CorrectnessGrade
        correct={result?.correct ?? null}
        onChange={(correct) => onChange(withCorrect(result, correct))}
      />
    </div>
  );
};
