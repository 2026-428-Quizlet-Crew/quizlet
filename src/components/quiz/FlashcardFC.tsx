"use client";

import {
  cardTypes,
  DEFAULT_RENDER_CONTEXT as ctx,
  type Flashcard,
} from "@/shared/classes";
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
  return (
    <FlipCard
      badge={cardTypes[card.cardType]?.label ?? card.cardType}
      front={card.renderStudyFront({ ctx })}
      back={card.renderStudyBack({ ctx })}
      revealed={revealed}
      onFlip={onFlip}
    />
  );
};
