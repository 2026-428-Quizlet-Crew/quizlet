"use client";

import type { Flashcard } from "@/shared/types/Card/Flashcard";
import { cardLabel, cardRenderContext } from "./cardPresentation";
import { FlipCard } from "./FlipCard";

interface FlashcardProps {
  card: Flashcard;
  revealed: boolean;
  onFlip: () => void;
}

/**
 * Shows the question; flips to show the answer when clicked. Render with
 * `key={card.id}` so moving to another card doesn't animate (and briefly
 * reveal) the new card's answer.
 */
export const FlashcardFC = ({ card, revealed, onFlip }: FlashcardProps) => {
  const ctx = cardRenderContext(card);
  return (
    <FlipCard
      badge={cardLabel(card)}
      front={!revealed ? card.renderStudyFront({ ctx }) : null}
      back={revealed ? card.renderStudyBack({ ctx }) : null}
      revealed={revealed}
      onFlip={onFlip}
    />
  );
};
