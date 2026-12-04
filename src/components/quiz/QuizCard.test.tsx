import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConceptFlashcard } from "@/shared/classes/Cards/ConceptCard/ConceptFlashcard";
import { QuizCard } from "./QuizCard";

const card = new ConceptFlashcard(
  "concept",
  "Powerhouse of the cell",
  "Mitochondria",
);

describe("QuizCard", () => {
  test("submits the typed answer with Enter", async () => {
    const onSubmit = jest.fn();
    render(<QuizCard card={card} entry={null} onSubmit={onSubmit} />);

    await userEvent.type(
      await screen.findByRole("textbox", { name: "Your answer" }),
      "mitochondria{Enter}",
    );

    expect(onSubmit).toHaveBeenCalledWith("mitochondria");
  });

  test("disables Submit until something is typed", async () => {
    const onSubmit = jest.fn();
    render(<QuizCard card={card} entry={null} onSubmit={onSubmit} />);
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
        card={card}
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
        card={card}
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
