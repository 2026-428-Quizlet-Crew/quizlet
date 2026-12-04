import { ConceptTypeDefinition } from "@/shared/classes/Cards/ConceptCard/ConceptTypeDefinition";
import { CardTypeDefinition } from "@/shared/types/Card/CardTypeDefinition";

export const cardTypes: { [key: string]: CardTypeDefinition } = {
  [ConceptTypeDefinition.id]: ConceptTypeDefinition,
};
