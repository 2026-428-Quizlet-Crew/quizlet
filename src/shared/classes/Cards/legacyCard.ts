import type { FlashcardDto } from "@/shared/types/Card/FlashcardDto";
import { cardFromStoredData } from "../Deck/cardFromStoredData";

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

/** Converts supported plain-text legacy cards while retaining their type. */
export const upgradeLegacyCard = (card: LegacyCardDto): FlashcardDto =>
  cardFromStoredData(card, "Legacy card").toDto();

/** Upgrades `value` if it's a legacy card, otherwise returns it unchanged. */
export const upgradeIfLegacy = <T>(value: T): T | FlashcardDto =>
  isLegacyCard(value) ? upgradeLegacyCard(value) : value;
