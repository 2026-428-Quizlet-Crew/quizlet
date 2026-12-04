import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DefinitionFlashcard } from "@/shared/classes/Cards/DefinitionCard/DefinitionFlashcard";
import {
  Flashcard,
  type QuizFrontProps,
  type QuizBackProps,
} from "@/shared/types/Card/Flashcard";
import { QuizCard } from "./QuizCard";

const card = () =>
  new DefinitionFlashcard(
    "definition",
    "Powerhouse of the cell",
    "Mitochondria",
  );

class BooleanCard extends Flashcard<string, boolean, boolean> {
  constructor() {
    super("boolean", "boolean", "Pick false", false);
  }
  renderEdit() {
    return null;
  }
  renderStudyFront() {
    return null;
  }
  renderStudyBack() {
    return null;
  }
  renderQuizFront({ onChange, onSubmitRequest }: QuizFrontProps<boolean>) {
    return (
      <button
        onClick={() => {
          onChange(false, true);
          onSubmitRequest();
        }}
      >
        False
      </button>
    );
  }
  renderQuizBack({ response }: QuizBackProps<boolean>) {
    return <p>{String(response)}</p>;
  }
  async emptyResponse() {
    return true;
  }
  async grade(response: boolean) {
    return { correct: !response, score: response ? 0 : 1 };
  }
  async validate() {
    return [];
  }
  toDto() {
    return {
      id: this.id,
      cardType: this.cardType,
      version: "1",
      question: this.question,
      answer: this.answer,
    };
  }
}

describe("QuizCard", () => {
  test("initializes through the card, respects completeness and submits with Enter", async () => {
    const first = card();
    const empty = jest.spyOn(first, "emptyResponse");
    const onSubmit = jest.fn(async () => {});
    render(<QuizCard card={first} entry={null} onSubmit={onSubmit} />);
    const input = await screen.findByRole("textbox", { name: "Your answer" });
    const submit = screen.getByRole("button", { name: "Submit" });
    expect(empty).toHaveBeenCalledTimes(1);
    expect(submit).toBeDisabled();
    await userEvent.type(input, "  {Enter}");
    expect(onSubmit).not.toHaveBeenCalled();
    await userEvent.type(input, "mitochondria{Enter}");
    expect(onSubmit).toHaveBeenCalledWith("  mitochondria");
  });

  test("supports false responses and a card changing then submitting in the same event", async () => {
    const onSubmit = jest.fn(async () => {});
    render(
      <QuizCard card={new BooleanCard()} entry={null} onSubmit={onSubmit} />,
    );
    await userEvent.click(await screen.findByRole("button", { name: "False" }));
    expect(onSubmit).toHaveBeenCalledWith(false);
  });

  test("renders only the submitted back through the card", () => {
    const first = card();
    const back = jest.spyOn(first, "renderQuizBack");
    render(
      <QuizCard
        card={first}
        entry={{
          response: "ribosome",
          result: { correct: false, score: 0 },
          overridden: false,
        }}
        onSubmit={jest.fn()}
      />,
    );
    expect(screen.getByText("Mitochondria")).toBeInTheDocument();
    expect(screen.getByText("ribosome")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(back).toHaveBeenCalledWith(
      expect.objectContaining({
        response: "ribosome",
        result: { correct: false, score: 0 },
      }),
    );
  });

  test("disables input and prevents duplicate submissions while grading", async () => {
    let finish!: () => void;
    const onSubmit = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    render(<QuizCard card={card()} entry={null} onSubmit={onSubmit} />);
    const input = await screen.findByRole("textbox");
    await userEvent.type(input, "x{Enter}");
    expect(screen.getByRole("button", { name: "Grading…" })).toBeDisabled();
    expect(input).toBeDisabled();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    await act(async () => finish());
  });

  test("keeps the draft after a failed grade and lets the user retry", async () => {
    const onSubmit = jest
      .fn()
      .mockRejectedValueOnce(new Error("Offline"))
      .mockResolvedValue(undefined);
    render(<QuizCard card={card()} entry={null} onSubmit={onSubmit} />);
    const input = await screen.findByRole("textbox");
    await userEvent.type(input, "x{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent("Offline");
    expect(input).toHaveValue("x");
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(onSubmit).toHaveBeenCalledTimes(2);
    await waitFor(() =>
      expect(screen.queryByRole("alert")).not.toBeInTheDocument(),
    );
  });

  test("reports an initialization failure and retries emptyResponse", async () => {
    const first = card();
    jest
      .spyOn(first, "emptyResponse")
      .mockRejectedValueOnce(new Error("Not ready"))
      .mockResolvedValue("");
    render(<QuizCard card={first} entry={null} onSubmit={jest.fn()} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Not ready");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("textbox")).toHaveValue("");
  });

  test("ignores an emptyResponse result from a previous card", async () => {
    const first = card();
    let finish!: (value: string) => void;
    jest.spyOn(first, "emptyResponse").mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const { rerender } = render(
      <QuizCard card={first} entry={null} onSubmit={jest.fn()} />,
    );
    rerender(<QuizCard card={card()} entry={null} onSubmit={jest.fn()} />);
    expect(await screen.findByRole("textbox")).toHaveValue("");
    await act(async () => finish("stale response"));
    expect(screen.getByRole("textbox")).toHaveValue("");
  });
});

describe("QuizCard asynchronous results", () => {
  test("submits the typed answer with Enter", async () => {
    const onSubmit = jest.fn();
    render(<QuizCard card={card()} entry={null} onSubmit={onSubmit} />);

    await userEvent.type(
      await screen.findByRole("textbox", { name: "Your answer" }),
      "mitochondria{Enter}",
    );

    expect(onSubmit).toHaveBeenCalledWith("mitochondria");
  });

  test("disables Submit until something is typed", async () => {
    const onSubmit = jest.fn();
    render(<QuizCard card={card()} entry={null} onSubmit={onSubmit} />);
    await screen.findByRole("textbox");
    const submit = screen.getByRole("button", { name: "Submit" });

    expect(submit).toBeDisabled();
    await userEvent.type(await screen.findByRole("textbox"), "x");
    expect(submit).toBeEnabled();
    await userEvent.click(submit);
    expect(onSubmit).toHaveBeenCalledWith("x");
  });

  test("shows the answer while grading, then the card's result", () => {
    const { rerender } = render(
      <QuizCard
        card={card()}
        entry={{ response: "ribosome", result: null, overridden: false }}
        onSubmit={jest.fn()}
      />,
    );

    expect(screen.getByText("Mitochondria")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Submit" }),
    ).not.toBeInTheDocument();

    rerender(
      <QuizCard
        card={card()}
        entry={{
          response: "ribosome",
          result: { score: 1, maxScore: 5, correct: false },
          overridden: false,
        }}
        onSubmit={jest.fn()}
      />,
    );
    expect(screen.getByText("Mitochondria")).toBeInTheDocument();
    expect(screen.getByText("ribosome")).toBeInTheDocument();
  });
});
