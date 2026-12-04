import {
  act,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { DeckService } from "@/service";
import { DeckInstance } from "@/shared/classes/Deck/DeckInstance";
import { StorageLocation } from "@/shared/types/StorageLocation";
import { useDeckVersion } from "./useDeckVersion";
import { useDeckList } from "./useDeckList";
import DeckList from "@/app/home/DeckList";
import userEvent from "@testing-library/user-event";

jest.mock("./useDeckVersion", () => ({ useDeckVersion: jest.fn(() => 0) }));

beforeEach(() => {
  jest.restoreAllMocks();
  jest.mocked(useDeckVersion).mockReturnValue(0);
  localStorage.clear();
  DeckService.resetForTests();
});

test("a failed list request exposes an error and can be retried", async () => {
  const list = jest
    .spyOn(DeckService.getInstance(), "list")
    .mockRejectedValueOnce(new Error("Unsupported card type"))
    .mockResolvedValueOnce([]);
  const { result } = renderHook(() => useDeckList());
  expect(result.current.decks).toBeNull();
  await waitFor(() =>
    expect(result.current.error).toBe("Unsupported card type"),
  );
  act(() => result.current.retry());
  expect(result.current.error).toBeNull();
  await waitFor(() => expect(result.current.decks).toEqual([]));
  expect(list).toHaveBeenCalledTimes(2);
});

test("an old list response cannot replace newer data", async () => {
  let finish!: (decks: DeckInstance[]) => void;
  const stale = DeckInstance.create({
    name: "Stale deck",
    cards: [],
    belongs_to: null,
    storage: StorageLocation.Local,
  });
  jest
    .spyOn(DeckService.getInstance(), "list")
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    )
    .mockResolvedValueOnce([]);
  const { result, rerender } = renderHook(() => useDeckList());
  jest.mocked(useDeckVersion).mockReturnValue(1);
  rerender();
  await waitFor(() => expect(result.current.decks).toEqual([]));
  await act(async () => finish([stale]));
  expect(result.current.decks).toEqual([]);
});

test("the home list shows saved legacy decks and logs unsupported cards", async () => {
  const key = "quizlet-bb.decks";
  const deck = {
    id: "deck-1",
    name: "Saved biology",
    belongs_to: null,
    storage: "local",
    created_at: 1,
    updated_at: 1,
    cards: [
      {
        id: "card-1",
        type: "definition",
        question: { format: "plain", source: "Q" },
        answer: { format: "plain", source: "A" },
      },
    ],
  };
  const raw = JSON.stringify({ [deck.id]: deck });
  localStorage.setItem(key, raw);
  const { unmount } = render(<DeckList />);
  expect(await screen.findByText("Saved biology")).toBeInTheDocument();
  expect(localStorage.getItem(key)).toBe(raw);
  unmount();

  localStorage.setItem(
    key,
    JSON.stringify({
      [deck.id]: {
        ...deck,
        cards: [{ ...deck.cards[0], type: "missing-plugin" }],
      },
    }),
  );
  const error = jest.spyOn(console, "error").mockImplementation(() => {});
  render(<DeckList />);
  await waitFor(() =>
    expect(error).toHaveBeenCalledWith(
      'Could not load deck "Saved biology"; skipping it.',
      expect.objectContaining({
        message: expect.stringContaining(
          'unsupported card type "missing-plugin"',
        ),
      }),
    ),
  );
  await waitFor(() =>
    expect(screen.queryByText("Loading decks…")).not.toBeInTheDocument(),
  );
  expect(screen.queryByText("Saved biology")).not.toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("the export button reports failed package preparation and allows retry", async () => {
  const deck = DeckInstance.create({
    name: "Export test",
    cards: [],
    belongs_to: null,
    storage: StorageLocation.Local,
  });
  jest.spyOn(DeckService.getInstance(), "list").mockResolvedValue([deck]);
  const exportDeck = jest
    .spyOn(DeckService.getInstance(), "export")
    .mockRejectedValueOnce(new Error("Package storage failed"))
    .mockResolvedValueOnce(undefined);
  render(<DeckList />);
  const button = await screen.findByRole("button", { name: "Export" });
  await userEvent.click(button);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Package storage failed",
  );
  expect(button).toBeEnabled();
  await userEvent.click(button);
  await waitFor(() =>
    expect(screen.queryByRole("alert")).not.toBeInTheDocument(),
  );
  expect(exportDeck).toHaveBeenCalledTimes(2);
});
