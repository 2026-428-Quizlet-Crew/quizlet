import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DeckInstance } from "@/shared/classes/Deck/DeckInstance";
import { DefinitionFlashcard } from "@/shared/classes/Cards/DefinitionCard/DefinitionFlashcard";
import { DefinitionTypeDefinition } from "@/shared/classes/Cards/DefinitionCard/DefinitionTypeDefinition";
import { ConceptFlashcard } from "@/shared/classes/Cards/ConceptCard/ConceptFlashcard";
import { ConceptTypeDefinition } from "@/shared/classes/Cards/ConceptCard/ConceptTypeDefinition";
import { cardTypes } from "@/shared/classes/Cards/CardTypes";
import { Flashcard, type EditProps } from "@/shared/types/Card/Flashcard";
import type { FlashcardDto } from "@/shared/types/Card/FlashcardDto";
import { StorageLocation } from "@/shared/types/StorageLocation";
import { LocalStorageDeckRepository } from "@/storage";
import DeckForm from "./DeckForm";
import { DeckDraft } from "./DeckDraft";

const mockPush = jest.fn();
const mockSave = jest.fn<Promise<void>, [DeckInstance, StorageLocation?]>();
const mockDelete = jest.fn<Promise<void>, [DeckInstance]>();

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("@/hooks/useSaveDeck", () => ({ useSaveDeck: () => mockSave }));
jest.mock("@/hooks/useDeleteDeck", () => ({ useDeleteDeck: () => mockDelete }));
jest.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ id: "user-1", name: "User" }),
}));
jest.mock("@/hooks/useStorageLocations", () => ({
  useStorageLocations: () => ["local", "cloud"],
}));

const makeDeck = () =>
  DeckInstance.create({
    name: "Biology",
    cards: [
      new DefinitionFlashcard(
        "definition",
        "Powerhouse of the cell",
        "Mitochondria",
      ),
    ],
    belongs_to: "original-owner",
    storage: StorageLocation.Local,
  });

class StructuredCard extends Flashcard<{ prompt: string }, boolean, boolean> {
  constructor(dto: FlashcardDto<{ prompt: string }, boolean>) {
    super(dto.id, dto.cardType, dto.question, dto.answer);
  }
  renderEdit({ value, onChange }: EditProps<{ prompt: string }, boolean>) {
    return (
      <>
        <input
          aria-label="Prompt"
          value={value.question.prompt}
          onChange={(event) =>
            onChange({ ...value, question: { prompt: event.target.value } })
          }
        />
        <input
          type="checkbox"
          aria-label="Correct answer"
          checked={value.answer}
          onChange={(event) =>
            onChange({
              ...value,
              answer: event.target.checked,
              id: "changed-id",
              cardType: "changed-type",
              version: "99",
            })
          }
        />
      </>
    );
  }
  renderStudyFront() {
    return null;
  }
  renderStudyBack() {
    return null;
  }
  renderQuizFront() {
    return null;
  }
  renderQuizBack() {
    return null;
  }
  async emptyResponse() {
    return false;
  }
  async grade(response: boolean) {
    return { correct: response === this.answer, score: 0 };
  }
  async validate() {
    return this.question.prompt.trim()
      ? []
      : [{ field: "question.prompt", message: "Write a prompt." }];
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
const registerStructured = () => {
  cardTypes.structured = {
    id: "structured",
    label: "Structured",
    version: "1",
    description: "Structured card",
    builtIn: false,
    createEmpty: async () => ({
      id: "factory-id",
      cardType: "structured",
      version: "1",
      question: { prompt: "" },
      answer: false,
    }),
    fromDto: (dto: FlashcardDto<{ prompt: string }, boolean>) =>
      new StructuredCard(dto),
    validateCardData: () => null,
  };
};

beforeEach(() => {
  jest.restoreAllMocks();
  mockPush.mockReset();
  mockSave.mockReset().mockResolvedValue(undefined);
  mockDelete.mockReset().mockResolvedValue(undefined);
  localStorage.clear();
});
afterEach(() => {
  delete cardTypes.structured;
});

describe("DeckForm", () => {
  test("creates, saves and reloads a deck using the definition implementation", async () => {
    const repository = new LocalStorageDeckRepository();
    mockSave.mockImplementation((deck) => repository.save(deck));
    const create = jest.spyOn(DefinitionTypeDefinition, "createEmpty");
    render(<DeckForm />);
    const user = userEvent.setup();
    await user.type(
      await screen.findByRole("textbox", { name: "Deck name" }),
      "  Biology  ",
    );
    await user.type(
      screen.getByRole("textbox", { name: "Question" }),
      "Powerhouse of the cell",
    );
    await user.type(
      screen.getByRole("textbox", { name: "Answer" }),
      "Mitochondria",
    );
    await user.click(screen.getByRole("button", { name: "Save locally" }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/"));
    const saved = mockSave.mock.calls[0][0];
    expect(create).toHaveBeenCalledTimes(1);
    expect(saved.name).toBe("Biology");
    expect(saved.belongs_to).toBe("user-1");
    expect(saved.cards[0]).toBeInstanceOf(DefinitionFlashcard);
    const reloaded = await repository.get(saved.id);
    expect(reloaded?.toDto()).toEqual(saved.toDto());
    expect(await reloaded?.cards[0].grade("mitochondria")).toEqual({
      correct: true,
      score: 100,
    });
  });

  test("edits existing cards without mutating them, preserving identity and ownership when moving storage", async () => {
    const deck = makeDeck();
    const original = deck.toDto();
    const renderEdit = jest.spyOn(DefinitionFlashcard.prototype, "renderEdit");
    render(<DeckForm existing={deck} />);
    const user = userEvent.setup();
    await user.clear(screen.getByRole("textbox", { name: "Question" }));
    await user.type(
      screen.getByRole("textbox", { name: "Question" }),
      "New question",
    );
    await user.click(screen.getByRole("button", { name: "Save on the cloud" }));
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    const [saved, previous] = mockSave.mock.calls[0];
    expect(renderEdit).toHaveBeenCalled();
    expect(saved.toDto()).toMatchObject({
      ...original,
      storage: "cloud",
      updated_at: expect.any(Number),
      cards: [{ ...original.cards[0], question: "New question" }],
    });
    expect(previous).toBe(StorageLocation.Local);
    expect(deck.toDto()).toEqual(original);
  });

  test("uses the target factory for type changes and preserves compatible text data", async () => {
    const deck = makeDeck();
    const create = jest.spyOn(ConceptTypeDefinition, "createEmpty");
    const edit = jest.spyOn(DefinitionFlashcard.prototype, "renderEdit");
    render(<DeckForm existing={deck} />);
    const previousEditor = edit.mock.calls[0][0];
    const user = userEvent.setup();
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Card 1 type" }),
      "concept",
    );
    expect(create).toHaveBeenCalledTimes(1);
    act(() =>
      previousEditor.onChange({
        ...previousEditor.value,
        question: "Late update from the old editor",
      }),
    );
    expect(screen.getByRole("combobox")).toHaveValue("concept");
    expect(screen.getByRole("textbox", { name: "Question" })).toHaveValue(
      "Powerhouse of the cell",
    );
    await user.click(screen.getByRole("button", { name: "Save locally" }));
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    const saved = mockSave.mock.calls[0][0].cards[0];
    expect(saved).toBeInstanceOf(ConceptFlashcard);
    expect(saved.id).toBe(deck.cards[0].id);
    expect(saved.toDto()).toMatchObject({
      cardType: "concept",
      version: "1.0",
      answer: "Mitochondria",
    });
  });

  test("adds cards through the factory and removes the selected card", async () => {
    render(<DeckForm existing={makeDeck()} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "+ Add card" }));
    expect(screen.getAllByRole("textbox", { name: "Question" })).toHaveLength(
      2,
    );
    await user.click(screen.getByRole("button", { name: "Remove card 2" }));
    expect(screen.getAllByRole("textbox", { name: "Question" })).toHaveLength(
      1,
    );
    await user.click(screen.getByRole("button", { name: "Remove card 1" }));
    await user.click(screen.getByRole("button", { name: "Save locally" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Add at least one card.",
    );
    expect(mockSave).not.toHaveBeenCalled();
  });

  test("awaits card validation and blocks changes and competing saves until it finishes", async () => {
    let finish!: (issues: { field: string; message: string }[]) => void;
    jest.spyOn(DefinitionFlashcard.prototype, "validate").mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    render(<DeckForm existing={makeDeck()} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Save locally" }));
    expect(screen.getByRole("textbox", { name: "Question" })).toBeDisabled();
    expect(screen.getByRole("combobox")).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Save on the cloud" }));
    expect(mockSave).not.toHaveBeenCalled();
    await act(async () =>
      finish([{ field: "answer", message: "Fix the answer." }]),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Card 1 (answer): Fix the answer.",
    );
    expect(screen.getByRole("textbox", { name: "Question" })).toBeEnabled();
    expect(mockSave).not.toHaveBeenCalled();
  });

  test("validates the name and both fields of an empty card", async () => {
    render(<DeckForm />);
    await screen.findByRole("textbox", { name: "Question" });
    await userEvent.click(screen.getByRole("button", { name: "Save locally" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Give the deck a name.");
    expect(alert).toHaveTextContent("Card 1 (question): Write a question.");
    expect(alert).toHaveTextContent("Card 1 (answer): Write an answer.");
    expect(mockSave).not.toHaveBeenCalled();
  });

  test("a failed save preserves edits and permits retry", async () => {
    mockSave.mockRejectedValueOnce(new Error("Storage unavailable"));
    render(<DeckForm existing={makeDeck()} />);
    const user = userEvent.setup();
    await user.type(screen.getByRole("textbox", { name: "Answer" }), "!");
    await user.click(screen.getByRole("button", { name: "Save locally" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Storage unavailable",
    );
    expect(screen.getByRole("textbox", { name: "Answer" })).toHaveValue(
      "Mitochondria!",
    );
    expect(mockPush).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Save locally" }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/"));
  });

  test("recovers from async initialization and type-factory failures", async () => {
    jest
      .spyOn(DefinitionTypeDefinition, "createEmpty")
      .mockRejectedValueOnce(new Error("Factory unavailable"));
    render(<DeckForm />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Factory unavailable",
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    const question = await screen.findByRole("textbox", { name: "Question" });
    await user.type(question, "Keep this question");
    jest
      .spyOn(ConceptTypeDefinition, "createEmpty")
      .mockRejectedValueOnce(new Error("Type unavailable"));
    await user.selectOptions(screen.getByRole("combobox"), "concept");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Type unavailable",
    );
    expect(screen.getByRole("combobox")).toHaveValue("definition");
    expect(question).toHaveValue("Keep this question");
  });

  test("reports rejected card validation without saving", async () => {
    jest
      .spyOn(DefinitionFlashcard.prototype, "validate")
      .mockRejectedValueOnce(new Error("Validator unavailable"));
    render(<DeckForm existing={makeDeck()} />);
    await userEvent.click(screen.getByRole("button", { name: "Save locally" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Validator unavailable",
    );
    expect(mockSave).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
  });

  test("edits structured JSON through the interface and keeps metadata under host control", async () => {
    registerStructured();
    const deck = makeDeck();
    render(<DeckForm existing={deck} />);
    const user = userEvent.setup();
    await user.selectOptions(screen.getByRole("combobox"), "structured");
    expect(screen.getByRole("textbox", { name: "Prompt" })).toHaveValue("");
    expect(
      screen.getByRole("checkbox", { name: "Correct answer" }),
    ).not.toBeChecked();
    await user.type(
      screen.getByRole("textbox", { name: "Prompt" }),
      "Choose true",
    );
    await user.click(screen.getByRole("checkbox", { name: "Correct answer" }));
    await user.click(screen.getByRole("button", { name: "Save locally" }));
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    const card = mockSave.mock.calls[0][0].cards[0];
    expect(card).toBeInstanceOf(StructuredCard);
    expect(card.toDto()).toEqual({
      id: deck.cards[0].id,
      cardType: "structured",
      version: "1",
      question: { prompt: "Choose true" },
      answer: true,
    });
  });

  test("copies nested JSON into the draft instead of changing an existing card", () => {
    const card = new StructuredCard({
      id: "nested",
      cardType: "structured",
      version: "1",
      question: { prompt: "Original" },
      answer: false,
    });
    const deck = makeDeck().update({ cards: [card] });
    const draft = DeckDraft.fromDeck(deck);
    (draft.cards[0].question as { prompt: string }).prompt = "Changed";
    expect(card.question.prompt).toBe("Original");
  });

  test("preserves the existing delete confirmation and awaits deletion", async () => {
    const deck = makeDeck();
    const confirm = jest.spyOn(window, "confirm").mockReturnValue(false);
    render(<DeckForm existing={deck} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Delete deck" }));
    expect(mockDelete).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    await user.click(screen.getByRole("button", { name: "Delete deck" }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/"));
    expect(mockDelete).toHaveBeenCalledWith(deck);
  });
});
