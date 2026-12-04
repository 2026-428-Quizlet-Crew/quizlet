"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import {
  type DeckInstance,
  type Grade,
  QuizAttempt,
  STAR_RATINGS,
} from "@/shared/classes";
import type { Json } from "@/shared/types/Json";
import { type UUID } from "@/shared/types/UUID";
import {
  CorrectnessGrade,
  QuizCard,
  QuizControls,
  StarGrade,
} from "@/components/quiz";
import MissedCards from "./MissedCards";
import QuizFinished from "./QuizFinished";
import DeckGate from "../DeckGate";
import {
  type KeyboardShortcuts,
  useKeyboardShortcuts,
} from "@/hooks/useKeyboardShortcuts";

export const QuizRunner = ({ deck }: { deck: DeckInstance }) => {
  const [attempt, setAttempt] = useState(() => QuizAttempt.start(deck));

  const submit = useCallback(
    async (response: Json) => {
      const updated = await attempt.submit(response);
      // Navigation or restart may have replaced this snapshot while grading.
      setAttempt((current) => (current === attempt ? updated : current));
    },
    [attempt],
  );
  const grade = useCallback((g: Grade) => setAttempt((a) => a.grade(g)), []);
  const next = useCallback(() => setAttempt((a) => a.next()), []);
  const previous = useCallback(() => setAttempt((a) => a.previous()), []);
  const restart = useCallback(() => setAttempt((a) => a.restart()), []);

  // `grade` ignores a grade of the wrong kind, so both sets can stay bound.
  useKeyboardShortcuts(
    useMemo((): KeyboardShortcuts => {
      const shortcuts: KeyboardShortcuts = {
        ArrowRight: next,
        ArrowLeft: previous,
        y: () => grade({ kind: "correct", correct: true }),
        n: () => grade({ kind: "correct", correct: false }),
      };
      for (const stars of STAR_RATINGS) {
        shortcuts[String(stars)] = () => grade({ kind: "stars", stars });
      }
      return shortcuts;
    }, [next, previous, grade]),
  );

  if (attempt.total === 0) {
    return (
      <p>
        This deck has no quizzable cards yet.{" "}
        <Link
          href={`/decks/${deck.id}/flashcards`}
          className="text-blue-600 hover:underline"
        >
          Study with flashcards
        </Link>
      </p>
    );
  }

  const card = attempt.current;
  const response = attempt.currentResponse;
  const cardResult = response?.result ?? null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-baseline justify-between">
        <h1 className="text-2xl font-bold">{deck.name}</h1>
        <Link
          href={`/decks/${deck.id}/edit`}
          className="text-sm text-blue-600 hover:underline"
        >
          Edit
        </Link>
      </div>

      {card ? (
        <>
          <QuizCard
            key={card.id}
            card={card}
            response={response}
            onSubmit={submit}
          />
          {/* Fixed height so the controls don't jump when grading appears. */}
          <div className="flex h-10 items-center justify-center">
            {response &&
              (card.cardType === "concept" ? (
                <StarGrade
                  stars={response.stars}
                  onChange={(stars) => grade({ kind: "stars", stars })}
                />
              ) : card.cardType === "definition" ? (
                <CorrectnessGrade
                  correct={cardResult?.correct ?? null}
                  onChange={(correct) => grade({ kind: "correct", correct })}
                />
              ) : null)}
          </div>
        </>
      ) : (
        <QuizFinished results={attempt.results} onRestart={restart} />
      )}

      <QuizControls
        position={Math.min(attempt.index + 1, attempt.total)}
        total={attempt.total}
        hasPrevious={attempt.hasPrevious}
        hasNext={attempt.hasNext}
        onPrevious={previous}
        onNext={next}
      />

      {attempt.isFinished ? (
        <MissedCards missed={attempt.results.missed} />
      ) : (
        <p className="text-center text-xs text-slate-500">
          Answer the card and select Submit. Use Y/N for definitions or 1–5 for
          concepts, then → for the next card.
        </p>
      )}
    </div>
  );
};

const Quiz = ({ deckId }: { deckId: UUID }) => {
  return (
    <DeckGate deckId={deckId}>
      {(deck) => (
        <QuizRunner key={`${deck.id}:${deck.updated_at}`} deck={deck} />
      )}
    </DeckGate>
  );
};

export default Quiz;
