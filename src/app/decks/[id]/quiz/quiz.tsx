"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  cardTypes,
  type DeckInstance,
  type GradeResult,
  QuizAttempt,
  withCorrect,
  withScore,
} from "@/shared/classes";
import type { Json } from "@/shared/types/Json";
import { type UUID } from "@/shared/types/UUID";
import { GradeControls, QuizCard, QuizControls } from "@/components/quiz";
import MissedCards from "./MissedCards";
import QuizFinished from "./QuizFinished";
import DeckGate from "../DeckGate";
import {
  type KeyboardShortcuts,
  useKeyboardShortcuts,
} from "@/hooks/useKeyboardShortcuts";

const MAX_SHORTCUT_SCORE = 9;

export const QuizRunner = ({ deck }: { deck: DeckInstance }) => {
  const [attempt, setAttempt] = useState(() => QuizAttempt.start(deck));

  // Start loading what grading needs (e.g. the concept model) right away.
  useEffect(() => {
    for (const type of new Set(deck.cards.map((card) => card.cardType))) {
      cardTypes[type]?.prepareGrading?.().catch((error: unknown) => {
        console.warn(`Couldn't prepare grading for "${type}" cards.`, error);
      });
    }
  }, [deck]);

  // Records the answer now; the card's async grade fills in the result later.
  const submit = (response: Json) => {
    const card = attempt.current;
    if (!card || attempt.revealed) return;
    setAttempt((a) => a.submit(response));
    card.grade(response).then(
      (result) => setAttempt((a) => a.applyResult(card.id, response, result)),
      (error: unknown) => {
        console.warn("Grading failed; the student grades it instead.", error);
        const message = error instanceof Error ? error.message : String(error);
        setAttempt((a) => a.gradingFailed(card.id, response, message));
      },
    );
  };
  const override = useCallback(
    (result: GradeResult) => setAttempt((a) => a.override(result)),
    [],
  );
  const next = useCallback(() => setAttempt((a) => a.next()), []);
  const previous = useCallback(() => setAttempt((a) => a.previous()), []);
  const restart = useCallback(() => setAttempt((a) => a.restart()), []);

  // Number keys change a score out of `maxScore`; Y/N grade right/wrong cards.
  useKeyboardShortcuts(
    useMemo((): KeyboardShortcuts => {
      const setCorrect = (correct: boolean) =>
        setAttempt((a) => {
          const entry = a.currentResponse;
          if (!entry || entry.result?.maxScore !== undefined) return a;
          return a.override(withCorrect(entry.result, correct));
        });
      const setScore = (score: number) =>
        setAttempt((a) => {
          const result = a.currentResponse?.result;
          if (result?.maxScore === undefined || score > result.maxScore) {
            return a;
          }
          return a.override(withScore(result, score));
        });

      const shortcuts: KeyboardShortcuts = {
        ArrowRight: next,
        ArrowLeft: previous,
        y: () => setCorrect(true),
        n: () => setCorrect(false),
      };
      for (let score = 1; score <= MAX_SHORTCUT_SCORE; score++) {
        shortcuts[String(score)] = () => setScore(score);
      }
      return shortcuts;
    }, [next, previous]),
  );

  const card = attempt.current;
  const entry = attempt.currentResponse;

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
          <QuizCard key={card.id} card={card} entry={entry} onSubmit={submit} />
          {/* Fixed height so the controls don't jump when grading appears. */}
          <div className="flex h-14 items-center justify-center">
            {entry && <GradeControls entry={entry} onChange={override} />}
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
          Type your answer and press Enter. Change the grade with 1–5 (or Y/N),
          then use → for the next card.
        </p>
      )}
    </div>
  );
};

const Quiz = ({ deckId }: { deckId: UUID }) => {
  return (
    <DeckGate deckId={deckId}>{(deck) => <QuizRunner deck={deck} />}</DeckGate>
  );
};

export default Quiz;
