import type { Json } from "../Json";
import type { UUID } from "../UUID";

/**
 * Data transfer object for a card: what gets stored in IndexedDB and exported.
 * `Q is the information necessary for the question (question string, options, bounds...) and `A` its
 * correct answer (blank template, range...). Each card type picks both shapes.
 */
/** Key of a card type in the registry, e.g. "definition" or "select-all". */
export type CardTypeId = string;

export type FlashcardDto<Q extends Json = Json, A extends Json = Json> = {
  id: UUID;
  cardType: CardTypeId;
  version: string;
  question: Q;
  answer: A;
};
