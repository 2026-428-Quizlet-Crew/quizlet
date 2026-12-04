import type { ReactNode } from "react";
import type { Json } from "@/shared/types/Json";
import type { UUID } from "@/shared/types/UUID";
import type { CardTypeId, FlashcardDto } from "./FlashcardDto";
import type { GradeResult } from "./GradeResult";
import type { RenderContext } from "./RenderContext";
import type { ValidationIssue } from "@/shared/types/Card/ValidationIssue";

/**
 * One card, as the runners and the editor see it. Built-in cards implement this
 * directly in React; custom cards are wrapped by an adapter that forwards each
 * call into their iframe, which is why everything except rendering is async.
 *
 * Q and A are the card type's question and answer shapes (see
 * {@link FlashcardDto}); R is the independent shape of the student's response.
 */
export abstract class Flashcard<
  Q extends Json = Json,
  A extends Json = Json,
  R extends Json = Json,
> {
  readonly id: UUID;
  readonly cardType: CardTypeId;
  readonly answer: A;
  response: R | undefined;
  /** Card-specific question data, interpreted by the rendering methods. */
  question: Q;
  protected constructor(id: UUID, type: CardTypeId, question: Q, answer: A) {
    this.id = id;
    this.question = question;
    this.cardType = type;
    this.answer = answer;
  }

  abstract renderEdit(props: EditProps<Q, A>): ReactNode;
  abstract renderStudyFront(props: StudyProps): ReactNode;
  abstract renderStudyBack(props: StudyProps): ReactNode;
  abstract renderQuizFront(props: QuizFrontProps<R>): ReactNode;
  abstract renderQuizBack(props: QuizBackProps<R>): ReactNode;

  /** The runner's incomplete starting response, before the student touches the input. */
  abstract emptyResponse(): Promise<R>;
  abstract grade(response: R): Promise<GradeResult>;
  /** Checks authored card data; nonempty issues block the editor from saving. */
  abstract validate(): Promise<ValidationIssue[]>;
  /** The card as stored and exported. */
  abstract toDto(): FlashcardDto<Q, A>;
}

// Callbacks in the props below use method syntax on purpose. TypeScript checks
// methods' parameters loosely, which lets a card with specific shapes still fit
// in a registry typed with the Json defaults. Arrow-function properties would
// reject it.

/** The editor owns the draft; the card shows it and reports edits. */
export interface EditProps<C extends Json, A extends Json> {
  value: FlashcardDto<C, A>;
  onChange(data: FlashcardDto<C, A>): void;
  ctx: RenderContext;
}

export interface StudyProps {
  ctx: RenderContext;
}

/** The runner owns the draft response and the Submit button. */
export interface QuizFrontProps<R extends Json> {
  response: R;
  /** `complete` tells the runner whether Submit can be enabled. */
  onChange(response: R, complete: boolean): void;
  /** E.g. Enter pressed in the input. The runner decides whether to submit. */
  onSubmitRequest(): void;
  ctx: RenderContext;
}

export interface QuizBackProps<R extends Json> {
  response: R;
  result: GradeResult;
  ctx: RenderContext;
}
