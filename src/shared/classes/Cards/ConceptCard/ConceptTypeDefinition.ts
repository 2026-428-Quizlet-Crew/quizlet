import { CardTypeDefinition } from "@/shared/types/Card/CardTypeDefinition";
import { FlashcardDto } from "@/shared/types/Card/FlashcardDto";
import { Json } from "@/shared/types/Json";
import { Flashcard } from "@/shared/types/Card/Flashcard";

export const ConceptTypeDefinition: CardTypeDefinition = {
  validateCardData(
    data: unknown,
    where: string,
    errors: string[],
  ): FlashcardDto | null {
    // TODO
    return null;
  },
  builtIn: true,
  description: "Self-graded. The answer should identify the key points.",
  id: "concept",
  label: "Concept",
  version: "1.0",

  createEmpty: async (): Promise<FlashcardDto<Json, Json>> => {
    throw new Error("not implemented");
    // TODO
  },

  fromDto: (data: FlashcardDto<Json, Json>): Flashcard<Json, Json, Json> => {
    throw new Error("not implemented");
    // TODO
  },
};
