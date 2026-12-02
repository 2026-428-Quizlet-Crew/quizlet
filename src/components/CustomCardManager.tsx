"use client";

import { useDeck } from "@/hooks/useDeck";
import { BaseDeck, CardType } from "@/shared/classes";
import type { UUID } from "@/shared/types/UUID";

/** Renders the selected cards and their question-answer content. */
const CustomCardManager = ({ deck }: { deck: BaseDeck }) => {
  // Page currently only displays Definition cards

  // TODO: shift to filtering for Custom Cards, shift to displaying code as well
  const cards = deck.cards.filter((card) => card.type === CardType.Definition);

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">{deck.name} — Custom Card Manager</h1>
      {cards.length > 0 ? (
        <ol className="flex flex-col gap-4">
          {cards.map((card) => (
            <li
              key={card.id}
              className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4"
            >
              <div>
                <h2 className="text-sm font-semibold text-slate-500">
                  Question
                </h2>
                <div>{card.question.render()}</div>
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-500">Answer</h2>
                <div>{card.answer.render()}</div>
              </div>
              <div>{/* Code snippet display area */}</div>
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
