"use client";

import { useEffect, useRef, useState } from "react";
import type { CardResponse } from "@/shared/classes";
import type { Flashcard, QuizFrontProps } from "@/shared/types/Card/Flashcard";
import type { Json } from "@/shared/types/Json";
import { buttonStyles } from "@/components/ui";
import { FlipCard } from "./FlipCard";
import { cardLabel, cardRenderContext } from "./cardPresentation";

interface QuizCardProps {
  card: Flashcard;
  entry: CardResponse | null;
  onSubmit: (response: Json) => void | Promise<void>;
}

const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const CardFront = ({
  card,
  ...props
}: QuizFrontProps<Json> & { card: Flashcard }) => (
  <>{card.renderQuizFront(props)}</>
);

export const QuizCard = ({
  card,
  entry: response,
  onSubmit,
}: QuizCardProps) => {
  const [draft, setDraft] = useState<{
    card: Flashcard;
    response: Json;
    complete: boolean;
  } | null>(null);
  const [initialError, setInitialError] = useState<{
    card: Flashcard;
    message: string;
  } | null>(null);
  const [loadVersion, setLoadVersion] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const latestDraft = useRef<typeof draft>(null);
  const ctx = cardRenderContext(card);

  useEffect(() => {
    if (response) return;
    let cancelled = false;
    const initialize = async () => {
      try {
        const value = await card.emptyResponse();
        if (!cancelled) {
          latestDraft.current = { card, response: value, complete: false };
          setDraft(latestDraft.current);
        }
      } catch (error) {
        if (!cancelled) setInitialError({ card, message: message(error) });
      }
    };
    void initialize();
    return () => {
      cancelled = true;
    };
  }, [card, loadVersion, response]);

  const currentDraft = draft?.card === card ? draft : null;
  const submit = async () => {
    const submittedDraft = latestDraft.current;
    if (
      response ||
      submittedDraft?.card !== card ||
      !submittedDraft.complete ||
      inFlight.current
    )
      return;
    inFlight.current = true;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await onSubmit(submittedDraft.response);
    } catch (error) {
      setSubmitError(message(error));
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  let front;
  if (response) {
    front = null;
  } else if (initialError?.card === card) {
    front = (
      <div role="alert">
        Could not prepare card: {initialError.message}.
        <button
          type="button"
          className={buttonStyles.secondary}
          onClick={() => {
            setInitialError(null);
            setLoadVersion((version) => version + 1);
          }}
        >
          Try again
        </button>
      </div>
    );
  } else if (!currentDraft) {
    front = <p role="status">Preparing card…</p>;
  } else {
    front = (
      <div className="flex w-full flex-col gap-4">
        <fieldset disabled={submitting} className="min-w-0 border-0 p-0">
          <CardFront
            card={card}
            response={currentDraft.response}
            onChange={(value, complete) => {
              if (!inFlight.current) {
                latestDraft.current = { card, response: value, complete };
                setDraft(latestDraft.current);
              }
            }}
            onSubmitRequest={() => {
              void submit();
            }}
            ctx={ctx}
          />
        </fieldset>
        <button
          type="button"
          disabled={!currentDraft.complete || submitting}
          className={buttonStyles.primary}
          onClick={() => {
            void submit();
          }}
        >
          {submitting ? "Grading…" : "Submit"}
        </button>
        {submitError && (
          <p role="alert">
            Could not grade answer: {submitError}. Try submitting again.
          </p>
        )}
      </div>
    );
  }

  return (
    <FlipCard
      badge={cardLabel(card)}
      front={front}
      back={
        response
          ? response.result
            ? card.renderQuizBack({
                response: response.response,
                result: response.result,
                ctx,
              })
            : card.renderStudyBack({ ctx })
          : null
      }
      revealed={response !== null}
    />
  );
};
