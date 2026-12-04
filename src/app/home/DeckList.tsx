"use client";

import Link from "next/link";
import { useState } from "react";
import { buttonStyles } from "@/components/ui";
import { useDeckList } from "@/hooks/useDeckList";
import { STORAGE_LOCATION_INFO } from "@/shared/types/StorageLocation";
import StudyMenu from "./StudyMenu";
import { useExportDeck } from "@/hooks/useExportDeck";

const DeckList = () => {
  const { decks, error, retry } = useDeckList();
  const exportDeck = useExportDeck();
  const [exportError, setExportError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<string | null>(null);
  const download = async (deck: NonNullable<typeof decks>[number]) => {
    setExportError(null);
    setExporting(deck.id);
    try {
      await exportDeck(deck);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : String(error));
    } finally {
      setExporting(null);
    }
  };

  if (error)
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        <p>Could not load decks: {error}</p>
        <button
          type="button"
          className={buttonStyles.secondary}
          onClick={retry}
        >
          Try again
        </button>
      </div>
    );
  if (decks === null) return <p>Loading decks…</p>;
  if (decks.length === 0) {
    return (
      <p className="text-slate-600">
        No decks yet.{" "}
        <Link href="/decks/new" className="text-blue-600 hover:underline">
          Create your first one
        </Link>
        .
      </p>
    );
  }

  return (
    <>
      {exportError && <p role="alert">Could not export deck: {exportError}</p>}
      <ul className="flex flex-col gap-3">
        {decks.map((deck) => (
          <li
            key={deck.id}
            className="relative flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
          >
            <Link
              href={`/decks/${deck.id}/edit`}
              aria-label={`Edit ${deck.name}`}
              className="absolute inset-0 z-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            />
            <div>
              <p className="font-semibold">{deck.name}</p>
              <p className="text-sm text-slate-500">
                {deck.cards.length} {deck.cards.length === 1 ? "card" : "cards"}{" "}
                · {STORAGE_LOCATION_INFO[deck.storage].label}
              </p>
            </div>
            <div className="relative z-10 flex gap-2">
              <button
                type="button"
                onClick={() => void download(deck)}
                disabled={exporting !== null}
                className={buttonStyles.danger}
              >
                Export
              </button>
              <Link
                href={`/decks/${deck.id}/edit`}
                className={buttonStyles.secondary}
              >
                Edit
              </Link>
              <StudyMenu deckId={deck.id} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
};

export default DeckList;
