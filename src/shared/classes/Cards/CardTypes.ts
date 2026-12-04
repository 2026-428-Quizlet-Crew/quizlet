import { ConceptTypeDefinition } from "@/shared/classes/Cards/ConceptCard/ConceptTypeDefinition";
import { DefinitionTypeDefinition } from "@/shared/classes/Cards/DefinitionCard/DefinitionTypeDefinition";
import type { CardTypeDefinition } from "@/shared/types/Card/CardTypeDefinition";
import type { CustomCardManifest } from "../CustomCard/CustomCardManifest";
import { CustomCardTypeDefinition } from "../CustomCard/CustomCardTypeDefinition";

export const cardTypes: { [key: string]: CardTypeDefinition } = {
  [ConceptTypeDefinition.id]: ConceptTypeDefinition,
  [DefinitionTypeDefinition.id]: DefinitionTypeDefinition,
};

export const getCardTypeDefinition = (id: string): CardTypeDefinition => {
  if (!Object.hasOwn(cardTypes, id)) {
    throw new Error(`Unsupported card type "${id}".`);
  }
  return cardTypes[id];
};

/** Register uploaded source after loading it; call the returned function when removing it. */
export const registerCustomCardType = (
  manifest: CustomCardManifest,
  source: string,
): (() => void) => {
  if (
    Object.hasOwn(cardTypes, manifest.id) ||
    ["__proto__", "constructor", "prototype"].includes(manifest.id)
  )
    throw new Error(
      `Card type "${manifest.id}" is already registered or reserved.`,
    );
  const definition = new CustomCardTypeDefinition(manifest, source);
  cardTypes[manifest.id] = definition;
  return () => {
    if (cardTypes[manifest.id] === definition) delete cardTypes[manifest.id];
    definition.dispose();
  };
};
