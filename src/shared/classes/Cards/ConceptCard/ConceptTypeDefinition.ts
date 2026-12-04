import type { CardTypeDefinition } from "@/shared/types/Card/CardTypeDefinition";
import { loadConceptModel } from "@/shared/grading/conceptModel";
import { ConceptFlashcard } from "./ConceptFlashcard";

export const ConceptTypeDefinition: CardTypeDefinition<string, string, string> =
  {
    validateCardData: ConceptFlashcard.validateCardData,
    builtIn: true,
    description: "Self-graded. The answer should identify the key points.",
    id: ConceptFlashcard.typeId,
    label: "Concept",
    version: ConceptFlashcard.version,
    createEmpty: ConceptFlashcard.createEmpty,
    fromDto: ConceptFlashcard.fromDto,
    prepareGrading: async () => {
      await loadConceptModel();
    },
  };
