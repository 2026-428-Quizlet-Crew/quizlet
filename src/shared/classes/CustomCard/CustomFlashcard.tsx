import {
  Flashcard,
  type EditProps,
  type QuizBackProps,
  type QuizFrontProps,
  type StudyProps,
} from "@/shared/types/Card/Flashcard";
import type { FlashcardDto } from "@/shared/types/Card/FlashcardDto";
import type { Json } from "@/shared/types/Json";
import type { GradeResult } from "@/shared/types/Card/GradeResult";
import type { ValidationIssue } from "@/shared/types/Card/ValidationIssue";
import { CustomCardFrame } from "./CustomCardFrame";
import { isGradeResult, isValidationIssues, isJson } from "./validation";
import type { CustomCardBundle, RequestBody } from "./CustomCardBridge";

export interface CustomCardHost {
  readonly bundle: CustomCardBundle;
  request(message: RequestBody): Promise<unknown>;
}

/** Adapts a sandboxed card to the same interface used by built-in cards. */
export class CustomFlashcard extends Flashcard {
  constructor(
    private readonly host: CustomCardHost,
    private readonly data: FlashcardDto,
  ) {
    super(data.id, data.cardType, data.question, data.answer);
  }
  renderEdit({ value, onChange, ctx }: EditProps<Json, Json>) {
    return (
      <CustomCardFrame
        bundle={this.host.bundle}
        state={{ view: "edit", data: value, ctx }}
        onDataChange={onChange}
      />
    );
  }
  renderStudyFront({ ctx }: StudyProps) {
    return (
      <CustomCardFrame
        bundle={this.host.bundle}
        state={{ view: "studyFront", data: this.toDto(), ctx }}
      />
    );
  }
  renderStudyBack({ ctx }: StudyProps) {
    return (
      <CustomCardFrame
        bundle={this.host.bundle}
        state={{ view: "studyBack", data: this.toDto(), ctx }}
      />
    );
  }
  renderQuizFront({
    response,
    onChange,
    onSubmitRequest,
    ctx,
  }: QuizFrontProps<Json>) {
    return (
      <CustomCardFrame
        bundle={this.host.bundle}
        state={{ view: "quizFront", data: this.toDto(), response, ctx }}
        onResponseChange={onChange}
        onSubmitRequest={onSubmitRequest}
      />
    );
  }
  renderQuizBack({ response, result, ctx }: QuizBackProps<Json>) {
    return (
      <CustomCardFrame
        bundle={this.host.bundle}
        state={{ view: "quizBack", data: this.toDto(), response, result, ctx }}
      />
    );
  }
  async emptyResponse(): Promise<Json> {
    const value = await this.host.request({ type: "emptyResponse" });
    if (!isJson(value))
      throw new Error("Custom card returned an invalid empty response.");
    return value;
  }
  async grade(response: Json): Promise<GradeResult> {
    const value = await this.host.request({
      type: "grade",
      data: this.toDto(),
      response,
    });
    if (!isGradeResult(value))
      throw new Error("Custom card returned an invalid grade.");
    return value;
  }
  async validate(): Promise<ValidationIssue[]> {
    const value = await this.host.request({
      type: "validate",
      data: this.toDto(),
    });
    if (!isValidationIssues(value))
      throw new Error("Custom card returned invalid validation issues.");
    return value;
  }
  toDto(): FlashcardDto {
    return { ...this.data, question: this.question, answer: this.answer };
  }
  toJSON(): FlashcardDto {
    return this.toDto();
  }
}
