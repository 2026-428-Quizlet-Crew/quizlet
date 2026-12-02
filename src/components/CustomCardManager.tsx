"use client";

import Link from "next/link";
import { useDeck } from "@/hooks/useDeck";
import { BaseDeck, CardType } from "@/shared/classes";
import type { UUID } from "@/shared/types/UUID";
import { buttonStyles } from "@/components/ui";

/**
 *  a custom card needs NAME, DESCRIPTION, LINK to code storage location
 */

/** Renders the selected cards and their question-answer content. */
const CustomCardManager = ({ deck }: { deck: BaseDeck }) => {
  // Page currently only displays Definition cards

  // TODO: shift to filtering for Custom Cards, shift to displaying code as well
  const cards = deck.cards.filter((card) => card.type === CardType.Definition);

  const openCode = () => {
    // TODO: Open the custom card's linked code.
  };
  const downloadCustomTemplate = () => {
    // TODO: Download the custom card template.
  };
  const uploadNewCustomType = () => {
    // TODO: Upload a new custom card type.
  };

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">Custom Card Manager</h1>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={downloadCustomTemplate}
          className={buttonStyles.secondary}
        >
          Download Custom Template
        </button>
        <button
          type="button"
          onClick={uploadNewCustomType}
          className={buttonStyles.secondary}
        >
          Upload New Custom Type
        </button>
        <Link
          href={`/decks/${deck.id}/edit`}
          className={buttonStyles.secondary}
        >
          Back to Deck Editor
        </Link>
      </div>
      {cards.length > 0 ? (
        <ol className="flex flex-col gap-4">
          {cards.map((card) => (
            <li
              key={card.id}
              className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4"
            >
              <div>
                <h2 className="text-sm font-semibold text-slate-500">Name</h2>
                <div>{card.question.render()}</div>
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-500">
                  Description
                </h2>
                <div>{card.answer.render()}</div>
              </div>
              <button
                type="button"
                onClick={openCode}
                className={buttonStyles.secondary}
              >
                View Code
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p>This deck has no Definition cards.</p>
      )}
    </section>
  );
};

/** Loads the deck by ID and renders its loading, error, or manager state. */
export const CustomCardManagerPage = ({ deckId }: { deckId: UUID }) => {
  const state = useDeck(deckId);

  if (state.status === "loading") return <p>Loading…</p>;
  if (state.status === "missing") return <p>Deck not found.</p>;
  if (state.status === "error") {
    return <p role="alert">Could not load deck: {state.message}.</p>;
  }

  return <CustomCardManager deck={state.deck} />;
};

export default CustomCardManager;
