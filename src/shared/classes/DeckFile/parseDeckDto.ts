import type { FlashcardDto } from "@/shared/types/Card/FlashcardDto";
import { newId } from "../../types/UUID";
import type { DeckPlacement } from "./DeckFileFormat";
import { cardFromStoredData } from "../Deck/cardFromStoredData";
import type { DeckDto } from "@/shared/classes/Deck/DeckInstance";
import { cardTypes } from "../Cards/CardTypes";
import { CustomCardTypeDefinition } from "../CustomCard/CustomCardTypeDefinition";
import {
  customCardBundleSignature,
  decodeCustomCardPackages,
  encodeCustomCardPackage,
} from "../CustomCard/CustomCardPackage";
import type { CardTypeDefinition } from "@/shared/types/Card/CardTypeDefinition";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const validateCard = (
  value: unknown,
  where: string,
  errors: string[],
  definitions: Readonly<Record<string, CardTypeDefinition>>,
): FlashcardDto | null => {
  if (!isRecord(value)) {
    errors.push(`${where} is not an object.`);
    return null;
  }

  try {
    // Imports never trust card identity, even if several cards share an id.
    return cardFromStoredData(
      { ...value, id: newId() },
      where,
      definitions,
    ).toDto();
  } catch (error) {
    errors.push(
      error instanceof Error
        ? error.message
        : `${where} contains invalid card data.`,
    );
    return null;
  }
};

/**
 * Checks untrusted input (e.g. a user's file) and builds a brand-new DeckDto
 * from it. Reads the name, cards, and implementation packages; ids and timestamps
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
  // Use private definitions while parsing. Failed imports must not install code.
  let packages: ReturnType<typeof decodeCustomCardPackages>;
  const definitions = { ...cardTypes };
  try {
    packages = decodeCustomCardPackages(value.customCards);
    for (const { bundle } of packages) {
      const existing = definitions[bundle.manifest.id];
      if (
        Object.hasOwn(definitions, bundle.manifest.id) &&
        (!(existing instanceof CustomCardTypeDefinition) ||
          customCardBundleSignature(existing.bundle) !==
            customCardBundleSignature(bundle))
      )
        throw new Error(
          `Card type "${bundle.manifest.id}" is already installed with different source or metadata.`,
        );
      definitions[bundle.manifest.id] = new CustomCardTypeDefinition(
        bundle.manifest,
        bundle.code,
      );
    }
  } catch (error) {
    return {
      deck: null,
      errors: [
        `${where}: ${error instanceof Error ? error.message : String(error)}`,
      ],
    };
  }
  const name = typeof value.name === "string" ? value.name.trim() : "";
  if (!name) errors.push(`${where} needs a name.`);
  if (!Array.isArray(value.cards)) {
    errors.push(`${where} needs a "cards" list.`);
    return { deck: null, errors };
  }

  const cards: FlashcardDto[] = [];
  value.cards.forEach((card: unknown, i) => {
    const dto = validateCard(
      card,
      `${where}, card ${i + 1}`,
      errors,
      definitions,
    );
    if (dto) cards.push(dto);
  });
  if (errors.length > 0) return { deck: null, errors };

  const now = Date.now();
  return {
    deck: {
      ...placement,
      id: newId(),
      name,
      cards,
      created_at: now,
      updated_at: now,
      ...(packages.length
        ? {
            customCards: packages
              .filter(({ bundle }) =>
                cards.some((card) => card.cardType === bundle.manifest.id),
              )
              .map(({ name, files }) => encodeCustomCardPackage(name, files)),
          }
        : {}),
    },
    errors,
  };
};
