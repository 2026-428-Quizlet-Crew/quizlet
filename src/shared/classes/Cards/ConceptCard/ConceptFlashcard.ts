import {
  EditProps,
  Flashcard,
  QuizBackProps,
  QuizFrontProps,
  StudyProps,
} from "@/shared/types/Card/Flashcard";
import { Json } from "@/shared/types/Json";
import { CardTypeId, FlashcardDto } from "@/shared/types/Card/FlashcardDto";
import { GradeResult } from "@/shared/types/Card/GradeResult";
import { ValidationIssue } from "@/shared/types/Card/ValidationIssue";
import { newId, UUID } from "@/shared/types/UUID";

export class ConceptFlashcard extends Flashcard<string, string, string> {
  constructor(
    cardType: CardTypeId,
    question: string,
    answer: string,
    id: UUID = newId(),
  ) {
    super(id, cardType, question, answer);
  }

  async emptyResponse(): Promise<string> {
    return "";
  }

  async grade(response: string): Promise<GradeResult> {
    if (response === this.answer) {
      return {
        correct: true,
        score: 100,
      } satisfies GradeResult;
    } else {
      //TODO Connor put your grader here, I think
      return {
        correct: false,
        score: 0,
      } satisfies GradeResult;
    }
  }

  renderEdit(props: EditProps<Json, Json>): React.ReactNode {
    return undefined;
  }

  renderQuizBack(props: QuizBackProps<Json>): React.ReactNode {
    return undefined;
  }

  renderQuizFront(props: QuizFrontProps<Json>): React.ReactNode {
    return undefined;
  }

  renderStudyBack(props: StudyProps): React.ReactNode {
    return undefined;
  }

  renderStudyFront(props: StudyProps): React.ReactNode {
    return undefined;
  }

  response: string | undefined;

  toDto(): FlashcardDto<string, string> {
    return undefined;
  }

  validate(): Promise<ValidationIssue[]> {
    return Promise.resolve([]);
  }
}
