import type { Json } from "../Json";
import type { Flashcard } from "@/shared/types/Card/Flashcard";
import type {
  CardTypeId,
  FlashcardDto,
} from "@/shared/types/Card/FlashcardDto";

/**
 * A kind of card (e.g. "Select all that apply"), as opposed to one card. Covers
 * everything needed before a {@link Flashcard} exists. There is one per card
 * type; built-ins are written by hand, and every custom type shares a generic
 * one built from its manifest.
 */
export type CardTypeDefinition<
  Q extends Json = Json,
  A extends Json = Json,
  R extends Json = Json,
> = {
  readonly id: CardTypeId;
  readonly version: string;
  readonly label: string;
  readonly description: string;
  readonly builtIn: boolean;

  createEmpty(): Promise<FlashcardDto<Q, A>>;
  /** Accept incomplete editor drafts; validate() determines whether they can be saved. */
  fromDto(data: FlashcardDto<Q, A>): Flashcard<Q, A, R>;
  validateCardData(
    data: unknown,
    where: string,
    errors: string[],
  ): FlashcardDto<Q, A> | null;
  /** Starts loading whatever `grade` needs (e.g. a model) before the first answer. */
  prepareGrading?(): Promise<void>;
  migrate?(
    data: FlashcardDto,
    fromVersion: string,
  ): Promise<FlashcardDto<Q, A>>;
};

// export interface CardTypeInfo {
//   label: string;
//   description: string;
// }
