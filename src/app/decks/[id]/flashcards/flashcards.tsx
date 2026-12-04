"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { type DeckInstance, StudySession } from "@/shared/classes";
import { type UUID } from "@/shared/types/UUID";
import { FlashcardFC, QuizControls } from "@/components/quiz";
import FlashcardsFinished from "./FlashcardsFinished";
import DeckGate from "../DeckGate";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";

export const FlashcardRunner = ({ deck }: { deck: DeckInstance }) => {
  const [session, setSession] = useState(() => StudySession.start(deck));

  const flip = useCallback(() => setSession((s) => s.flip()), []);
  const next = useCallback(() => setSession((s) => s.next()), []);
  const previous = useCallback(() => setSession((s) => s.previous()), []);
  const restart = useCallback(() => setSession((s) => s.restart()), []);

  useKeyboardShortcuts(
    useMemo(
      () => ({ " ": flip, ArrowRight: next, ArrowLeft: previous }),
      [flip, next, previous],
    ),
  );

  const card = session.current;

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
        <FlashcardFC
          key={card.id}
          card={card}
          revealed={session.revealed}
          onFlip={flip}
        />
      ) : (
        <FlashcardsFinished total={session.total} onRestart={restart} />
      )}

      <QuizControls
        position={Math.min(session.index + 1, session.total)}
        total={session.total}
        hasPrevious={session.hasPrevious}
        hasNext={session.hasNext}
        onPrevious={previous}
        onNext={next}
      />

      <p className="text-center text-xs text-slate-500">
        Click the card or press Space to flip. Use ← and → to move between
        cards.
      </p>
    </div>
  );
};

const Flashcards = ({ deckId }: { deckId: UUID }) => {
  return (
    <DeckGate deckId={deckId}>
      {(deck) => (
        <FlashcardRunner key={`${deck.id}:${deck.updated_at}`} deck={deck} />
      )}
    </DeckGate>
  );
};

export default Flashcards;
