"use client";

import { useMemo } from "react";
import type { FlashcardDto } from "@/shared/types/Card/FlashcardDto";
import {
  cardTypes,
  getCardTypeDefinition,
} from "@/shared/classes/Cards/CardTypes";
import { cardRenderContext } from "@/components/quiz";

interface CardEditorProps {
  index: number;
  card: FlashcardDto;
  onChange: (card: FlashcardDto) => void;
  onTypeChange: (type: string) => void;
  onRemove: () => void;
}

const CardEditor = ({
  index,
  card,
  onChange,
  onTypeChange,
  onRemove,
}: CardEditorProps) => {
  const definition = getCardTypeDefinition(card.cardType);
  const instance = useMemo(() => definition.fromDto(card), [definition, card]);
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
            onChange={(event) => onTypeChange(event.target.value)}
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
      {instance.renderEdit({
        value: card,
        onChange,
        ctx: cardRenderContext(instance),
      })}
    </li>
  );
};

export default CardEditor;
