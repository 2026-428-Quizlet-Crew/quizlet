"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { DeckInstance } from "@/shared/classes/Deck/DeckInstance";
import type { FlashcardDto } from "@/shared/types/Card/FlashcardDto";
import CardEditor from "./CardEditor";
import { DeckDraft, emptyCardDto } from "./DeckDraft";
import { buttonStyles } from "@/components/ui";
import {
  STORAGE_LOCATION_INFO,
  type StorageLocation,
} from "@/shared/types/StorageLocation";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useDeleteDeck } from "@/hooks/useDeleteDeck";
import { useSaveDeck } from "@/hooks/useSaveDeck";
import { useStorageLocations } from "@/hooks/useStorageLocations";

interface DeckFormProps {
  existing?: DeckInstance;
}
const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const DeckForm = ({ existing }: DeckFormProps) => {
  const router = useRouter();
  const user = useCurrentUser();
  const locations = useStorageLocations();
  const saveDeck = useSaveDeck();
  const deleteDeck = useDeleteDeck();
  const [draft, setDraft] = useState<DeckDraft | null>(() =>
    existing ? DeckDraft.fromDeck(existing) : null,
  );
  const [errors, setErrors] = useState<string[]>([]);
  const [initialError, setInitialError] = useState<string | null>(null);
  const [loadVersion, setLoadVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const leaving = useRef(false);
  const navigateHome = () => {
    router.push("/");
    leaving.current = true;
  };

  useEffect(() => {
    if (existing) return;
    let cancelled = false;
    const initialize = async () => {
      try {
        const empty = await DeckDraft.empty();
        if (!cancelled) setDraft(empty);
      } catch (error) {
        if (!cancelled) setInitialError(message(error));
      }
    };
    void initialize();
    return () => {
      cancelled = true;
    };
  }, [existing, loadVersion]);

  const run = async (action: () => Promise<void>) => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setErrors([]);
    try {
      await action();
    } catch (error) {
      setErrors([message(error)]);
    } finally {
      if (!leaving.current) {
        locked.current = false;
        setBusy(false);
      }
    }
  };

  const updateCard = (original: FlashcardDto, next: FlashcardDto) => {
    if (locked.current) return;
    setDraft(
      (current) =>
        current && {
          ...current,
          cards: current.cards.map((card) =>
            card.id === original.id &&
            card.cardType === original.cardType &&
            card.version === original.version
              ? {
                  ...next,
                  id: original.id,
                  cardType: original.cardType,
                  version: original.version,
                }
              : card,
          ),
        },
    );
  };
  const removeCard = (id: string) => {
    if (locked.current) return;
    setDraft(
      (current) =>
        current && {
          ...current,
          cards: current.cards.filter((card) => card.id !== id),
        },
    );
  };
  const addCard = () =>
    run(async () => {
      const card = await emptyCardDto();
      setDraft(
        (current) => current && { ...current, cards: [...current.cards, card] },
      );
    });
  const changeType = (original: FlashcardDto, type: string) =>
    run(async () => {
      const replacement = await DeckDraft.changeType(original, type);
      setDraft(
        (current) =>
          current && {
            ...current,
            cards: current.cards.map((card) =>
              card.id === original.id ? replacement : card,
            ),
          },
      );
    });
  const save = (storage: StorageLocation) =>
    run(async () => {
      if (!draft) return;
      const cards = DeckDraft.toCards(draft);
      const problems = await DeckDraft.validate(draft, cards);
      if (problems.length > 0) {
        setErrors(problems);
        return;
      }
      const changes = { name: draft.name.trim(), cards };
      const deck = existing
        ? existing.update({ ...changes, storage })
        : DeckInstance.create({
            ...changes,
            storage,
            belongs_to: user?.id ?? null,
          });
      await saveDeck(deck, existing?.storage);
      navigateHome();
    });
  const remove = () => {
    if (
      !existing ||
      !window.confirm(`Delete "${existing.name}"? This can't be undone.`)
    )
      return;
    void run(async () => {
      await deleteDeck(existing);
      navigateHome();
    });
  };

  const openCustomCardManager = () => {
    if (!existing || locked.current) return;
    router.push(`/decks/${existing.id}/manager`);
  };

  if (!draft)
    return initialError ? (
      <div role="alert">
        Could not prepare deck: {initialError}.
        <button
          type="button"
          className={buttonStyles.secondary}
          onClick={() => {
            setInitialError(null);
            setLoadVersion((version) => version + 1);
          }}
        >
          Try again
        </button>
      </div>
    ) : (
      <p role="status">Preparing deck…</p>
    );

  return (
    <form onSubmit={(event) => event.preventDefault()}>
      <fieldset
        disabled={busy}
        className="flex min-w-0 flex-col gap-6 border-0 p-0"
        aria-busy={busy}
      >
        <h1 className="text-2xl font-bold">
          {existing ? "Edit deck" : "Create a deck"}
        </h1>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Deck name</span>
          <input
            className="rounded-md border border-slate-300 bg-white px-3 py-2"
            value={draft.name}
            onChange={(event) => {
              if (!locked.current)
                setDraft(
                  (current) =>
                    current && { ...current, name: event.target.value },
                );
            }}
            placeholder="e.g. Biology chapter 3"
          />
        </label>
        <ol className="flex flex-col gap-4">
          {draft.cards.map((card, index) => (
            <CardEditor
              key={`${card.id}:${card.cardType}`}
              index={index}
              card={card}
              onChange={(next) => updateCard(card, next)}
              onTypeChange={(type) => {
                void changeType(card, type);
              }}
              onRemove={() => removeCard(card.id)}
            />
          ))}
        </ol>
        <button
          type="button"
          onClick={() => {
            void addCard();
          }}
          className={buttonStyles.secondary}
        >
          + Add card
        </button>
        {errors.length > 0 && (
          <ul
            role="alert"
            className="list-inside list-disc rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {errors.map((error, index) => (
              <li key={index}>{error}</li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {locations.map((location) => (
            <button
              key={location}
              type="button"
              onClick={() => {
                void save(location);
              }}
              className={buttonStyles.primary}
            >
              {STORAGE_LOCATION_INFO[location].saveLabel}
            </button>
          ))}
          {existing && (
            <button
              type="button"
              onClick={openCustomCardManager}
              className={buttonStyles.secondary}
            >
              Custom Card Manager
            </button>
          )}
          {existing && (
            <button
              type="button"
              onClick={remove}
              className={`${buttonStyles.danger} ml-auto`}
            >
              Delete deck
            </button>
          )}
        </div>
      </fieldset>
    </form>
  );
};

export default DeckForm;
