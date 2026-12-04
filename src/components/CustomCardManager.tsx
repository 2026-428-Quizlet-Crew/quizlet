"use client";

import Link from "next/link";
import { useDeck } from "@/hooks/useDeck";
import type { DeckInstance } from "@/shared/classes/Deck/DeckInstance";
import { DefinitionFlashcard } from "@/shared/classes/Cards/DefinitionCard/DefinitionFlashcard";
import type { UUID } from "@/shared/types/UUID";
import { buttonStyles } from "@/components/ui";

/**
 *  a custom card needs NAME, DESCRIPTION, LINK to code storage location
 *
 *  This page has 6 TODOs: 3 implementations and 3 refactors for the custom card interface
 *
 *  refactoring to display custom cards instead of definition cards will require an array of
 *  custom card types to be stored alongside the deck, and a way to display the name and description
 *  of each custom card type. See Ethan for details.
 *
 *  Current implementation for demonstration purposes displays definition cards only, with
 *  the question in place of NAME and the answer in place of DESCRIPTION. The render calls for such
 *  will need to be replaced with the custom card's name and description once the refactor is complete.
 *
 */

/** Renders the selected cards and their question-answer content. */
const CustomCardManager = ({ deck }: { deck: DeckInstance }) => {
  // Page currently only displays Definition cards
  // TODO: shift to filtering for Custom Cards, shift to displaying code as well
  const cards = deck.cards.filter(
    (card): card is DefinitionFlashcard => card instanceof DefinitionFlashcard,
  );

  const openCode = () => {
    // TODO: Open the custom card's linked code to be viewed by the user.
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

                {/* TODO: switch to displaying the custom cards's name */}

                <div>{card.renderStudyFront()}</div>
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-500">
                  Description
                </h2>

                {/* TODO: switch to displaying the custom cards's description */}

                <div>{card.renderStudyBack()}</div>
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
