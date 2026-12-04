import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CardTypeDefinition } from "@/shared/types/Card/CardTypeDefinition";
import { CardTypeId, FlashcardDto } from "./FlashcardDto";
import {
  QuizBackProps,
  QuizFrontProps,
  EditProps,
  Flashcard,
} from "./Flashcard";
import { RenderContext } from "./RenderContext";

import { newId } from "@/shared/types/UUID";

// A sample built-in card type, written against the interfaces the way
// definition and concept will be.

type TrueFalseResponse = boolean | null;

class TrueFalseCard extends Flashcard<string, TrueFalseResponse> {
  toDto(): FlashcardDto<string, TrueFalseResponse> {
    return this.data;
  }
  data: FlashcardDto<string, TrueFalseResponse>;
  constructor(data: FlashcardDto<string, TrueFalseResponse>) {
    super(data.id, "true-false", data.question, data.answer);
    this.data = data;
  }

  renderEdit({ value, onChange }: EditProps<string, TrueFalseResponse>) {
    return (
      <input
        aria-label="Question"
        value={value.question}
        onChange={(e) => onChange({ ...value, question: e.target.value })}
      />
    );
  }

  renderStudyFront() {
    return <p>{this.question}</p>;
  }

  renderStudyBack() {
    return <p>{this.answer ? "True" : "False"}</p>;
  }

  renderQuizFront({ response, onChange }: QuizFrontProps<TrueFalseResponse>) {
    return [true, false].map((value) => (
      <button
        key={String(value)}
        aria-pressed={response === value}
        onClick={() => onChange(value, true)}
      >
        {value ? "True" : "False"}
      </button>
    ));
  }

  renderQuizBack({ result }: QuizBackProps<TrueFalseResponse>) {
    return <p>{result.correct ? "Correct" : "Incorrect"}</p>;
  }

  async emptyResponse() {
    return null;
  }

  async grade(response: TrueFalseResponse) {
    const correct = response === this.answer;
    return { score: correct ? 1 : 0, correct };
  }

  async validate() {
    return this.question.trim()
      ? []
      : [{ field: "question", message: "Write a question." }];
  }
}

const TrueFalseType = {
  id: "true-false",
  version: "1",
  label: "True / false",
  description: "The student picks true or false.",
  builtIn: true,
  createEmpty: async () =>
    Promise.resolve({
      id: newId(),
      cardType: "true-false",
      version: "1",
      question: "",
      answer: true,
    }),
  fromDto: (data) => new TrueFalseCard(data),
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  validateCardData: (data: unknown, _where: string, _errors: string[]) =>
    data as FlashcardDto<string, TrueFalseResponse>,
} satisfies CardTypeDefinition<string, TrueFalseResponse>;

// Runners and the editor only see the default (Json) generics.
const registry: Record<CardTypeId, CardTypeDefinition> = {
  "true-false": TrueFalseType,
};

const ctx: RenderContext = { theme: "light", seed: 1 };

const sampleCard = () =>
  TrueFalseType.fromDto({
    id: newId(),
    cardType: "true-false",
    version: "1",
    question: "The sun is a star.",
    answer: true,
  });

describe("Flashcard interfaces", () => {
  test("a registered type creates a blank card that fails validation", async () => {
    const definition = registry["true-false"];
    const card = definition.fromDto(await definition.createEmpty());

    expect(card.cardType).toBe("true-false");
    expect(await card.validate()).toEqual([
      { field: "question", message: "Write a question." },
    ]);
  });

  test("the quiz front reports the response and that it is complete", async () => {
    const onChange = jest.fn();
    const card = sampleCard();
    render(
      <>
        {card.renderQuizFront({
          response: await card.emptyResponse(),
          onChange,
          onSubmitRequest: jest.fn(),
          ctx,
        })}
      </>,
    );

    await userEvent.click(screen.getByRole("button", { name: "True" }));

    expect(onChange).toHaveBeenCalledWith(true, true);
  });

  test("grades the response and shows the result on the back", async () => {
    const card = sampleCard();
    const result = await card.grade(false);
    render(<>{card.renderQuizBack({ response: false, result, ctx })}</>);

    expect(result).toEqual({ score: 0, correct: false });
    expect(screen.getByText("Incorrect")).toBeInTheDocument();
  });

  test("toData returns what fromData was given", () => {
    const card = sampleCard();

    expect(TrueFalseType.fromDto(card.toDto()).toDto()).toEqual(card.toDto());
  });
});
