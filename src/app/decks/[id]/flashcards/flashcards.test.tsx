import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DeckInstance } from "@/shared/classes/Deck/DeckInstance";
import { DefinitionFlashcard } from "@/shared/classes/Cards/DefinitionCard/DefinitionFlashcard";
import { ConceptFlashcard } from "@/shared/classes/Cards/ConceptCard/ConceptFlashcard";
import { StorageLocation } from "@/shared/types/StorageLocation";
import { FlashcardRunner } from "./flashcards";

test("study uses card views with stable context through flips, navigation and restart", async () => {
  const definition = new DefinitionFlashcard(
    "definition",
    "Powerhouse of the cell",
    "Mitochondria",
  );
  const concept = new ConceptFlashcard(
    "concept",
    "Why is the sky blue?",
    "Rayleigh scattering",
  );
  const front = jest.spyOn(definition, "renderStudyFront");
  const back = jest.spyOn(definition, "renderStudyBack");
  const deck = DeckInstance.create({
    name: "Biology",
    cards: [definition, concept],
    belongs_to: null,
    storage: StorageLocation.Local,
  });
  render(<FlashcardRunner deck={deck} />);
  const user = userEvent.setup();
  expect(screen.getByText(definition.question)).toBeInTheDocument();
  expect(screen.queryByText(definition.answer)).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Show answer" }));
  expect(screen.getByText(definition.answer)).toBeInTheDocument();
  expect(screen.queryByText(definition.question)).not.toBeInTheDocument();
  expect(back.mock.calls[0]).toEqual(front.mock.calls[0]);
  fireEvent.keyDown(window, { key: "ArrowRight" });
  expect(screen.getByText(concept.question)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Previous card" }));
  expect(screen.getByText(definition.question)).toBeInTheDocument();
  expect(screen.queryByText(definition.answer)).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Next card" }));
  await user.click(screen.getByRole("button", { name: "Next card" }));
  expect(screen.getByText("You finished the deck!")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Study again" }));
  expect(screen.getByText(definition.question)).toBeInTheDocument();
  expect(screen.getByText("1 / 2")).toBeInTheDocument();
});
