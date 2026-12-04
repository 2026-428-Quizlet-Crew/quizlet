import {
  type EditProps,
  Flashcard,
  type QuizBackProps,
  type QuizFrontProps,
} from "@/shared/types/Card/Flashcard";
import type {
  CardTypeId,
  FlashcardDto,
} from "@/shared/types/Card/FlashcardDto";
import type { GradeResult } from "@/shared/types/Card/GradeResult";
import type { ValidationIssue } from "@/shared/types/Card/ValidationIssue";
import { newId, type UUID } from "@/shared/types/UUID";
import { predictConceptScore } from "@/shared/grading/conceptModel";
import { MAX_CONCEPT_SCORE, scoreToStars } from "@/shared/grading/scoreToStars";

type ConceptCardDto = FlashcardDto<string, string>;

/** 3/5 or better counts as correct; 1–2 is a missed card. */
const PASSING_SCORE = 3;

const normalize = (text: string): string =>
  text.trim().replace(/\s+/g, " ").toLowerCase();

const contentIssues = (question: string, answer: string): ValidationIssue[] => {
  const issues: ValidationIssue[] = [];
  if (!question.trim()) {
    issues.push({ field: "question", message: "Write a question." });
  }
  if (!answer.trim()) {
    issues.push({ field: "answer", message: "Write an answer." });
  }
  return issues;
};

export class ConceptFlashcard extends Flashcard<string, string, string> {
  static readonly typeId = "concept";
  static readonly version = "1.0";

  constructor(
    cardType: CardTypeId,
    question: string,
    answer: string,
    id: UUID = newId(),
    readonly version: string = ConceptFlashcard.version,
  ) {
    super(id, cardType, question, answer);
  }

  static async createEmpty(): Promise<ConceptCardDto> {
    return new ConceptFlashcard(ConceptFlashcard.typeId, "", "").toDto();
  }

  static fromDto(data: ConceptCardDto): ConceptFlashcard {
    return new ConceptFlashcard(
      data.cardType,
      data.question,
      data.answer,
      data.id,
      data.version,
    );
  }

  static validateCardData(
    data: unknown,
    where: string,
    errors: string[],
  ): ConceptCardDto | null {
    if (typeof data !== "object" || data === null || Array.isArray(data)) {
      errors.push(`${where} is not an object.`);
      return null;
    }

    const { id, cardType, version, question, answer } = data as Record<
      string,
      unknown
    >;
    const problems: string[] = [];
    if (typeof id !== "string" || !id.trim()) problems.push("needs an id.");
    if (cardType !== ConceptFlashcard.typeId) {
      problems.push('must have card type "concept".');
    }
    if (version !== ConceptFlashcard.version) {
      problems.push(`has an unsupported version "${String(version)}".`);
    }
    if (typeof question !== "string" || typeof answer !== "string") {
      problems.push("needs a text question and answer.");
    } else {
      problems.push(
        ...contentIssues(question, answer).map((issue) => issue.message),
      );
    }
    errors.push(...problems.map((problem) => `${where} ${problem}`));
    if (
      problems.length > 0 ||
      typeof id !== "string" ||
      cardType !== ConceptFlashcard.typeId ||
      version !== ConceptFlashcard.version ||
      typeof question !== "string" ||
      typeof answer !== "string"
    ) {
      return null;
    }
    return { id, cardType, version, question, answer };
  }

  async emptyResponse(): Promise<string> {
    return "";
  }

  /**
   * Scores the answer 1–5 with the ASAG model by comparing it to this card's
   * answer. The quiz shows it as "n/5" and the student can change it. An exact
   * match (ignoring case and spacing) gets 5 without running the model. Rejects
   * if the model can't load (e.g. offline), so the student grades it instead.
   */
  async grade(response: string): Promise<GradeResult> {
    const score =
      normalize(response) === normalize(this.answer)
        ? MAX_CONCEPT_SCORE
        : scoreToStars(await predictConceptScore(response, this.answer));
    return {
      correct: score >= PASSING_SCORE,
      score,
      maxScore: MAX_CONCEPT_SCORE,
    } satisfies GradeResult;
  }

  renderEdit({ value, onChange }: EditProps<string, string>) {
    return (
      <div className="flex flex-col gap-4 sm:flex-row">
        {(["question", "answer"] as const).map((field) => (
          <label key={field} className="flex flex-1 flex-col gap-1">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              {field === "question" ? "Question" : "Answer"}
            </span>
            <textarea
              className="min-h-20 rounded-md border border-slate-300 bg-white p-2 text-sm"
              value={value[field]}
              onChange={(event) =>
                onChange({ ...value, [field]: event.target.value })
              }
            />
          </label>
        ))}
      </div>
    );
  }

  renderQuizBack({ response, result }: QuizBackProps<string>) {
    return (
      <div className="flex w-full flex-col gap-4">
        <dl className="grid w-full grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-3 text-left">
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Correct
          </dt>
          <dd className="whitespace-pre-wrap">{this.answer}</dd>
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Yours
          </dt>
          <dd className="whitespace-pre-wrap">{response}</dd>
        </dl>
        {result.feedback && <p>{result.feedback}</p>}
      </div>
    );
  }

  renderQuizFront({
    response,
    onChange,
    onSubmitRequest,
  }: QuizFrontProps<string>) {
    return (
      <div className="flex w-full flex-col items-center gap-6">
        <p className="whitespace-pre-wrap">{this.question}</p>
        <input
          type="text"
          aria-label="Your answer"
          autoComplete="off"
          autoFocus
          className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-base"
          value={response}
          onChange={(event) => {
            const answer = event.target.value;
            onChange(answer, answer.trim().length > 0);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              if (response.trim()) onSubmitRequest();
            }
          }}
        />
      </div>
    );
  }

  renderStudyBack() {
    return <p className="whitespace-pre-wrap">{this.answer}</p>;
  }

  renderStudyFront() {
    return <p className="whitespace-pre-wrap">{this.question}</p>;
  }

  toDto(): FlashcardDto<string, string> {
    return {
      id: this.id,
      cardType: this.cardType,
      version: this.version,
      question: this.question,
      answer: this.answer,
    };
  }

  toJSON(): ConceptCardDto {
    return this.toDto();
  }

  async validate(): Promise<ValidationIssue[]> {
    return contentIssues(this.question, this.answer);
  }
}
