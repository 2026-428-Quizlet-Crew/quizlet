"use client";

import { useMemo } from "react";
import {
  cardTypes,
  DEFAULT_RENDER_CONTEXT as ctx,
  type FlashcardDto,
} from "@/shared/classes";

interface CardEditorProps {
  index: number;
  card: FlashcardDto;
  onChange: (card: FlashcardDto) => void;
  onRemove: () => void;
}

const CardEditor = ({ index, card, onChange, onRemove }: CardEditorProps) => {
  const definition = cardTypes[card.cardType];
  const flashcard = useMemo(() => definition.fromDto(card), [definition, card]);

  // Switching type starts a blank card of that type, keeping its id.
  const changeType = async (type: string) => {
    const blank = await cardTypes[type].createEmpty();
    onChange({ ...blank, id: card.id });
  };

  return (
    <li className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-500">
          Card {index + 1}
        </span>
        <div className="flex items-center gap-2">
          <select
            aria-label={`Card ${index + 1} type`}
            title={definition.description}
            className="rounded border border-slate-300 bg-white px-2 py-1 text-sm"
            value={card.cardType}
            onChange={(e) => changeType(e.target.value)}
          >
            {Object.values(cardTypes).map((type) => (
              <option key={type.id} value={type.id}>
                {type.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onRemove}
            className="rounded px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 hover:text-red-600"
            aria-label={`Remove card ${index + 1}`}
          >
            Remove
          </button>
        </div>
      </div>
      {flashcard.renderEdit({ value: card, onChange, ctx })}
    </li>
  );
};

export default CardEditor;
