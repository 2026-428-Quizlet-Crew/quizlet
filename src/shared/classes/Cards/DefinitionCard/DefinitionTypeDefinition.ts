import type { CardTypeDefinition } from "@/shared/types/Card/CardTypeDefinition";
import { DefinitionFlashcard } from "./DefinitionFlashcard";

export const DefinitionTypeDefinition: CardTypeDefinition<
  string,
  string,
  string
> = {
  validateCardData: DefinitionFlashcard.validateCardData,
  builtIn: true,
  description:
    "The answer must be an exact match, ignoring case and extra whitespace.",
  id: DefinitionFlashcard.typeId,
  label: "Definition",
  version: DefinitionFlashcard.version,
  createEmpty: DefinitionFlashcard.createEmpty,
  fromDto: DefinitionFlashcard.fromDto,
};
