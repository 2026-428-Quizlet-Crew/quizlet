import type { FlashcardDto } from "@/shared/types/Card/FlashcardDto";
import { newId } from "@/shared/types/UUID";
import { ConceptFlashcard } from "./ConceptCard/ConceptFlashcard";

/** A card saved before the card-type registry, e.g. still in localStorage. */
interface LegacyCardDto {
  id: string;
  type?: string;
  question: { format?: string; source: string };
  answer: { format?: string; source: string };
}

const isContent = (value: unknown): value is { source: string } =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { source?: unknown }).source === "string";

export const isLegacyCard = (value: unknown): value is LegacyCardDto => {
  if (typeof value !== "object" || value === null || "cardType" in value) {
    return false;
  }
  const card = value as Record<string, unknown>;
  return isContent(card.question) && isContent(card.answer);
};

/**
 * Old cards were "definition", "concept" or "function" with `{ format, source }`
 * content. Only concept cards exist now, so each becomes one with the same
 * text. An exact answer still gets full marks from the concept grader.
 */
export const upgradeLegacyCard = (card: LegacyCardDto): FlashcardDto => ({
  id: typeof card.id === "string" && card.id ? card.id : newId(),
  cardType: ConceptFlashcard.typeId,
  version: ConceptFlashcard.version,
  question: card.question.source,
  answer: card.answer.source,
});

/** Upgrades `value` if it's a legacy card, otherwise returns it unchanged. */
export const upgradeIfLegacy = <T>(value: T): T | FlashcardDto =>
  isLegacyCard(value) ? upgradeLegacyCard(value) : value;
