import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DeckInstance } from "@/shared/classes/Deck/DeckInstance";
import { DefinitionFlashcard } from "@/shared/classes/Cards/DefinitionCard/DefinitionFlashcard";
import { ConceptFlashcard } from "@/shared/classes/Cards/ConceptCard/ConceptFlashcard";
import type { Flashcard } from "@/shared/types/Card/Flashcard";
import type { GradeResult } from "@/shared/types/Card/GradeResult";
import { StorageLocation } from "@/shared/types/StorageLocation";
import { QuizRunner } from "./quiz";

jest.mock("@/shared/grading/conceptModel", () => ({
  loadConceptModel: jest.fn(async () => ({})),
  predictConceptScore: jest.fn(async () => 0),
}));

const definition = () =>
  new DefinitionFlashcard(
    "definition",
    "Powerhouse of the cell",
    "Mitochondria",
  );
const deckOf = (...cards: Flashcard[]) =>
  DeckInstance.create({
    name: "Biology",
    cards,
    belongs_to: null,
    storage: StorageLocation.Local,
  });

describe("QuizRunner", () => {
  test("runs both built-ins, allows overriding concept grading and reviews missed cards", async () => {
    const concept = new ConceptFlashcard(
      "concept",
      "Why is the sky blue?",
      "Rayleigh scattering",
    );
    const back = jest.spyOn(concept, "renderQuizBack");
    render(<QuizRunner deck={deckOf(definition(), concept)} />);
    const user = userEvent.setup();
    await user.type(await screen.findByRole("textbox"), "mitochondria{Enter}");
    await user.click(await screen.findByRole("button", { name: "Next card" }));
    await user.type(await screen.findByRole("textbox"), "No idea{Enter}");
    await user.click(await screen.findByRole("radio", { name: "2 stars" }));
    await user.click(screen.getByRole("button", { name: "Next card" }));
    expect(screen.getByText("You finished the deck!")).toBeInTheDocument();
    expect(screen.getByText("1 of 2 cards correct")).toBeInTheDocument();
    expect(screen.getByText("Missed (1)")).toBeInTheDocument();
    expect(screen.getByText("Rayleigh scattering")).toBeInTheDocument();
    expect(screen.getByText("No idea")).toBeInTheDocument();
    expect(back).toHaveBeenLastCalledWith(
      expect.objectContaining({
        response: "No idea",
        result: { correct: false, score: 2, maxScore: 5 },
      }),
    );
    await user.click(screen.getByRole("button", { name: "Study again" }));
    expect(await screen.findByRole("textbox")).toHaveValue("");
    expect(screen.getByText("1 / 2")).toBeInTheDocument();
  });

  test("a definition correctness override updates the summary", async () => {
    render(<QuizRunner deck={deckOf(definition())} />);
    const user = userEvent.setup();
    await user.type(await screen.findByRole("textbox"), "ribosome{Enter}");
    await user.click(screen.getByRole("button", { name: "Yes" }));
    await user.click(screen.getByRole("button", { name: "Next card" }));
    expect(screen.getByText("1 of 1 card correct")).toBeInTheDocument();
    expect(screen.getByText("You didn't miss any!")).toBeInTheDocument();
  });

  test("a late grade updates its answer without changing the current card", async () => {
    const slow = definition();
    let finish!: (result: GradeResult) => void;
    jest.spyOn(slow, "grade").mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    render(<QuizRunner deck={deckOf(definition(), slow)} />);
    const user = userEvent.setup();
    await user.type(await screen.findByRole("textbox"), "mitochondria{Enter}");
    await user.click(screen.getByRole("button", { name: "Next card" }));
    await user.type(await screen.findByRole("textbox"), "stale{Enter}");
    expect(screen.getByRole("button", { name: "Next card" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Previous card" }));
    await act(async () => finish({ correct: false, score: 0 }));
    expect(screen.getByText("1 / 2")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next card" }));
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("stale")).toBeInTheDocument();
  });
});
