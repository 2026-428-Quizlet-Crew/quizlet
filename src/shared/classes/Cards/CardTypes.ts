import { ConceptTypeDefinition } from "@/shared/classes/Cards/ConceptCard/ConceptTypeDefinition";
import { DefinitionTypeDefinition } from "@/shared/classes/Cards/DefinitionCard/DefinitionTypeDefinition";
import type { CardTypeDefinition } from "@/shared/types/Card/CardTypeDefinition";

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
