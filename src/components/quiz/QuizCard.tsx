"use client";

import { useEffect, useState } from "react";
import {
  type CardResponse,
  cardTypes,
  DEFAULT_RENDER_CONTEXT as ctx,
  type Flashcard,
} from "@/shared/classes";
import type { Json } from "@/shared/types/Json";
import { buttonStyles } from "@/components/ui";
import { FlipCard } from "./FlipCard";

interface QuizCardProps {
  card: Flashcard;
  entry: CardResponse | null;
  onSubmit: (response: Json) => void;
}

/**
 * One quiz card: the card's own input on the front, its result on the back.
 * Render with `key={card.id}` so each card starts with a fresh draft.
 */
export const QuizCard = ({ card, entry, onSubmit }: QuizCardProps) => {
  const [draft, setDraft] = useState<{ response: Json; complete: boolean }>();

  useEffect(() => {
    let current = true;
    card.emptyResponse().then((response) => {
      if (current) setDraft({ response, complete: false });
    });
    return () => {
      current = false;
    };
  }, [card]);

  const submit = () => {
    if (draft?.complete) onSubmit(draft.response);
  };

  // Once answered, the front drops its input so it can't keep keyboard focus
  // (and swallow the grading shortcuts) behind the flipped card.
  const front = entry ? (
    card.renderStudyFront({ ctx })
  ) : (
    <div className="flex w-full flex-col items-center gap-4">
      {draft &&
        card.renderQuizFront({
          response: draft.response,
          onChange: (response, complete) => setDraft({ response, complete }),
          onSubmitRequest: submit,
          ctx,
        })}
      <button
        type="button"
        disabled={!draft?.complete}
        onClick={submit}
        className={buttonStyles.primary}
      >
        Submit
      </button>
    </div>
  );

  const back =
    entry &&
    (entry.result ? (
      card.renderQuizBack({
        response: entry.response,
        result: entry.result,
        ctx,
      })
    ) : (
      // No result yet (grading, or it failed): show the answer meanwhile.
      <div className="flex w-full flex-col items-center gap-2">
        {card.renderStudyBack({ ctx })}
      </div>
    ));

  return (
    <FlipCard
      badge={cardTypes[card.cardType]?.label ?? card.cardType}
      front={front}
      back={back}
      revealed={entry !== null}
    />
  );
};
