"use client";

import { buttonStyles } from "@/components/ui";

interface CorrectnessGradeProps {
  correct: boolean | null;
  onChange: (correct: boolean) => void;
}

const selected = "ring-2 ring-blue-500 ring-offset-1";

/** "Did you get it right?" Yes/No, for overriding an auto-graded answer. */
export const CorrectnessGrade = ({
  correct,
  onChange,
}: CorrectnessGradeProps) => {
  return (
    <div className="flex items-center justify-center gap-3">
      <span className="text-sm text-slate-700">{correct ? 'Correct ✅' : 'Incorrect ❌'}</span>
      <button
        type="button"
        onClick={() => onChange(!correct)}
        className={`${buttonStyles.secondary}`}
      >
        Mark as {!correct ? 'correct' : 'incorrect'}
      </button>
    </div>
  );
};
