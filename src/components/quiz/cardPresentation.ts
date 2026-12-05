import { cardTypes } from "@/shared/classes/Cards/CardTypes";
import type { Flashcard } from "@/shared/types/Card/Flashcard";
import type { RenderContext } from "@/shared/types/Card/RenderContext";

export const cardLabel = (card: Flashcard): string =>
  cardTypes[card.cardType]?.label ?? card.cardType;

/** Stable across edits, flips, navigation and missed-card review. The app uses a light theme. */
export const cardRenderContext = (card: Flashcard): RenderContext => ({
  theme: "light",
  seed: Array.from(card.id).reduce(
    (seed, char) => (seed * 31 + char.charCodeAt(0)) >>> 0,
    0,
  ),
});
