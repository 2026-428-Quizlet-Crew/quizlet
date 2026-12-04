import type { FlashcardDto } from "@/shared/types/Card/FlashcardDto";
import { newId } from "../../types/UUID";
import type { DeckPlacement } from "./DeckFileFormat";
import { cardTypes } from "@/shared/classes/Cards/CardTypes";
import { upgradeIfLegacy } from "@/shared/classes/Cards/legacyCard";
import { DeckDto } from "@/shared/classes/Deck/DeckInstance";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const validateCard = (
  input: unknown,
  where: string,
  errors: string[],
): FlashcardDto | null => {
  // 0. files exported before the card-type registry use the old card shape
  const value = upgradeIfLegacy(input);

  // 1. determine that we have been given an object of some sort
  if (!isRecord(value)) {
    errors.push(`${where} is not an object.`);
    return null;
  }

  // 2. extract the type from the object
  let type: string;
  try {
    type = String(value.cardType);
    if (!(type in cardTypes)) {
      errors.push(`${where} has an unknown type "${type}".`);
      return null;
    }
  } catch {
    errors.push(`${where} does not declare a card type`);
    return null;
  }

  // 3. turn the object into a DTO; using the extracted type to identify the right function to call. validateCard
  // will return null on failure.
  return cardTypes[type].validateCardData(value, where, errors);
};

/**
 * Checks untrusted input (e.g. a user's file) and builds a brand-new DeckDto
 * from it. Only `name` and the cards' content are read: ids and timestamps
 * are freshly generated and placement comes from the caller, so an import can
 * never overwrite an existing deck or claim someone else's ownership.
 */
export const parseDeckDto = (
  value: unknown,
  where: string,
  placement: DeckPlacement,
): { deck: DeckDto | null; errors: string[] } => {
  if (!isRecord(value)) {
    return { deck: null, errors: [`${where} is not an object.`] };
  }

  const errors: string[] = [];
  const name = typeof value.name === "string" ? value.name.trim() : "";
  if (!name) errors.push(`${where} needs a name.`);
  if (!Array.isArray(value.cards)) {
    errors.push(`${where} needs a "cards" list.`);
    return { deck: null, errors };
  }

  const cards = value.cards.map((card: unknown, i) =>
    validateCard(card, `${where}, card ${i + 1}`, errors),
  );
  if (errors.length > 0) return { deck: null, errors };

  const now = Date.now();
  return {
    deck: {
      ...placement,
      id: newId(),
      name,
      cards: cards as FlashcardDto[],
      created_at: now,
      updated_at: now,
    },
    errors,
  };
};
