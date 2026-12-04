import { ConceptTypeDefinition } from "@/shared/classes/Cards/ConceptCard/ConceptTypeDefinition";
import { DefinitionTypeDefinition } from "@/shared/classes/Cards/DefinitionCard/DefinitionTypeDefinition";
import { CardTypeDefinition } from "@/shared/types/Card/CardTypeDefinition";

export const cardTypes: { [key: string]: CardTypeDefinition } = {
  [ConceptTypeDefinition.id]: ConceptTypeDefinition,
  [DefinitionTypeDefinition.id]: DefinitionTypeDefinition,
};
