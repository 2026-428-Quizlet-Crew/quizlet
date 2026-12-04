"use client";

import { useId, useState } from "react";

interface StarGradeProps {
  stars: number | null;
  onChange: (stars: number) => void;
  /** How many stars there are. */
  max?: number;
  label?: string;
}

export const StarGrade = ({
  stars,
  onChange,
  max = 5,
  label = "How'd you do?",
}: StarGradeProps) => {
  const labelId = useId();
  const [hovered, setHovered] = useState<number | null>(null);
  const ratings = Array.from({ length: max }, (_, i) => i + 1);

  const starColor = (rating: number): string => {
    if (hovered !== null) {
      return rating <= hovered ? "text-amber-400" : "text-slate-300";
    }
    return stars !== null && rating <= stars
      ? "text-amber-500"
      : "text-slate-300";
  };

  return (
    <div className="flex items-center justify-center gap-3">
      <span id={labelId} className="text-sm text-slate-700">
        {label}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        className="flex gap-1"
        onMouseLeave={() => setHovered(null)}
      >
        {ratings.map((rating) => (
          <button
            key={rating}
            type="button"
            role="radio"
            aria-checked={stars === rating}
            aria-label={`${rating} ${rating === 1 ? "star" : "stars"}`}
            onClick={() => onChange(rating)}
            onMouseEnter={() => setHovered(rating)}
            className={`text-3xl leading-none transition-colors ${starColor(rating)}`}
          >
            ★
          </button>
        ))}
      </div>
    </div>
  );
};
