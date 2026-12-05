import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FlashcardDto } from "@/shared/types/Card/FlashcardDto";
import { ConceptFlashcard } from "./ConceptFlashcard";
import { ConceptTypeDefinition } from "./ConceptTypeDefinition";

const ctx = { theme: "light", seed: 1 } as const;
const sample = (): FlashcardDto<string, string> => ({
  id: "concept-1",
  cardType: "concept",
  version: "1.0",
  question: "Why is the sky blue?",
  answer: "Rayleigh scattering",
});

describe("ConceptFlashcard", () => {
  test("creates independent blank cards and reports missing content", async () => {
    const first = await ConceptTypeDefinition.createEmpty();
    const second = await ConceptTypeDefinition.createEmpty();

    expect(first.id).not.toBe(second.id);
    expect(first).toMatchObject({
      cardType: "concept",
      version: "1.0",
      question: "",
      answer: "",
    });
    expect(await ConceptTypeDefinition.fromDto(first).validate()).toEqual([
      { field: "question", message: "Write a question." },
      { field: "answer", message: "Write an answer." },
    ]);
    expect(
      await new ConceptFlashcard("concept", " \n", " \t").validate(),
    ).toHaveLength(2);
    expect(await ConceptTypeDefinition.fromDto(sample()).validate()).toEqual(
      [],
    );
  });

  test("round-trips stored data without persisting a student's response", () => {
    const dto = sample();
    const card = ConceptFlashcard.fromDto(dto);
    card.response = "My response";

    expect(card.toDto()).toEqual(dto);
    expect(JSON.parse(JSON.stringify(card))).toEqual(dto);
    expect(ConceptTypeDefinition.fromDto(card.toDto()).toDto()).toEqual(dto);
  });

  test("validates unknown data through the registered type", () => {
    const errors: string[] = [];
    expect(
      ConceptTypeDefinition.validateCardData(sample(), "Card 1", errors),
    ).toEqual(sample());
    expect(errors).toEqual([]);
  });

  test.each([
    null,
    [],
    { ...sample(), id: "" },
    { ...sample(), cardType: "definition" },
    { ...sample(), version: "2.0" },
    { ...sample(), question: { source: "Old content shape" } },
    { ...sample(), answer: false },
    { ...sample(), question: " " },
    { ...sample(), answer: " " },
  ])("rejects invalid card data: %j", (value) => {
    const errors: string[] = [];
    expect(
      ConceptTypeDefinition.validateCardData(value, "Card 2", errors),
    ).toBeNull();
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.every((error) => error.startsWith("Card 2 "))).toBe(true);
  });

  test("editing updates the host draft without mutating the card", async () => {
    const card = ConceptFlashcard.fromDto(sample());
    const onChange = jest.fn();
    const Editor = () => {
      const [value, setValue] = useState(card.toDto());
      return card.renderEdit({
        value,
        onChange: (next) => {
          setValue(next);
          onChange(next);
        },
        ctx,
      });
    };
    render(<Editor />);
    const user = userEvent.setup();
    await user.clear(screen.getByRole("textbox", { name: "Question" }));
    await user.type(
      screen.getByRole("textbox", { name: "Question" }),
      "New question",
    );
    await user.clear(screen.getByRole("textbox", { name: "Answer" }));
    await user.type(
      screen.getByRole("textbox", { name: "Answer" }),
      "New answer",
    );

    expect(onChange).toHaveBeenLastCalledWith({
      ...sample(),
      question: "New question",
      answer: "New answer",
    });
    expect(card.toDto()).toEqual(sample());
  });

  test("study views reveal only their own side", () => {
    const card = ConceptFlashcard.fromDto(sample());
    const { rerender } = render(<>{card.renderStudyFront()}</>);
    expect(screen.getByText(card.question)).toBeInTheDocument();
    expect(screen.queryByText(card.answer)).not.toBeInTheDocument();

    rerender(<>{card.renderStudyBack()}</>);
    expect(screen.getByText(card.answer)).toBeInTheDocument();
    expect(screen.queryByText(card.question)).not.toBeInTheDocument();
  });

  test("quiz input reports completeness and requests submission only for nonblank responses", async () => {
    const card = ConceptFlashcard.fromDto(sample());
    const onChange = jest.fn();
    const onSubmitRequest = jest.fn();
    const Front = () => {
      const [response, setResponse] = useState("");
      return card.renderQuizFront({
        response,
        onChange: (next, complete) => {
          setResponse(next);
          onChange(next, complete);
        },
        onSubmitRequest,
        ctx,
      });
    };
    expect(await card.emptyResponse()).toBe("");
    render(<Front />);
    const input = screen.getByRole("textbox", { name: "Your answer" });
    const user = userEvent.setup();

    expect(screen.getByText(card.question)).toBeInTheDocument();
    expect(screen.queryByText(card.answer)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Submit" }),
    ).not.toBeInTheDocument();
    await user.type(input, "  {Enter}");
    expect(onChange).toHaveBeenLastCalledWith("  ", false);
    expect(onSubmitRequest).not.toHaveBeenCalled();

    await user.type(input, "Scattering");
    expect(onChange).toHaveBeenLastCalledWith("  Scattering", true);
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    expect(onSubmitRequest).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    expect(onSubmitRequest).toHaveBeenCalledTimes(1);
  });

  test("quiz back displays the reference answer, response and grader feedback", () => {
    const card = ConceptFlashcard.fromDto(sample());
    render(
      <>
        {card.renderQuizBack({
          response: "Light scatters",
          result: {
            score: 0,
            correct: false,
            feedback: "Mention the wavelength.",
          },
          ctx,
        })}
      </>,
    );

    expect(screen.getByText(card.answer)).toBeInTheDocument();
    expect(screen.getByText("Light scatters")).toBeInTheDocument();
    expect(screen.getByText("Mention the wavelength.")).toBeInTheDocument();
  });
});
