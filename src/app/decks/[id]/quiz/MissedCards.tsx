"use client";

import type { MissedCard } from "@/shared/classes";
import { cardRenderContext } from "@/components/quiz";

const MissedCards = ({ missed }: { missed: MissedCard[] }) => {
  if (missed.length === 0) {
    return (
      <p className="text-center text-slate-600">You didn&apos;t miss any!</p>
    );
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Missed ({missed.length})</h2>
      <ul className="flex flex-col gap-3">
        {missed.map(({ card, response }) => (
          <li
            key={card.id}
            className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="font-medium">
                {card.renderStudyFront({ ctx: cardRenderContext(card) })}
              </div>
              <span className="shrink-0 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800">
                {response.stars !== null
                  ? `${response.stars} ${response.stars === 1 ? "star" : "stars"}`
                  : "Incorrect"}
              </span>
            </div>
            {card.renderQuizBack({
              response: response.response,
              result: response.result,
              ctx: cardRenderContext(card),
            })}
          </li>
        ))}
      </ul>
    </section>
  );
};

export default MissedCards;
