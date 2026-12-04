import { cardTypes } from "../Cards/CardTypes";
import type { Flashcard } from "@/shared/types/Card/Flashcard";
import type { CardTypeDefinition } from "@/shared/types/Card/CardTypeDefinition";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Hydrate current cards, or convert the previous built-in plain-text schema. */
export const cardFromStoredData = (
  value: unknown,
  where: string,
  definitions: Readonly<Record<string, CardTypeDefinition>> = cardTypes,
): Flashcard => {
  if (!isRecord(value)) throw new Error(`${where} is not a card object.`);

  const legacy = !Object.hasOwn(value, "cardType");
  const cardType = legacy ? value.type : value.cardType;
  if (typeof cardType !== "string" || !cardType) {
    throw new Error(`${where} does not declare a card type.`);
  }
  if (!Object.hasOwn(definitions, cardType)) {
    throw new Error(`${where} uses unsupported card type "${cardType}".`);
  }
  const definition = definitions[cardType];
  let data: unknown = value;

  if (legacy) {
    if (cardType !== "definition" && cardType !== "concept") {
      throw new Error(
        `${where} has no conversion for legacy type "${cardType}".`,
      );
    }
    const text = (side: "question" | "answer"): string => {
      const content = value[side];
      if (!isRecord(content) || typeof content.source !== "string") {
        throw new Error(`${where} has an invalid legacy ${side}.`);
      }
      if (content.format !== "plain") {
        throw new Error(
          `${where} uses legacy ${side} format "${String(content.format)}", which cannot be converted to plain text automatically.`,
        );
      }
      return content.source;
    };
    data = {
      id: value.id,
      cardType,
      version: definition.version,
      question: text("question"),
      answer: text("answer"),
    };
  }

  const errors: string[] = [];
  const dto = definition.validateCardData(data, where, errors);
  if (!dto || errors.length > 0) {
    throw new Error(errors.join(" ") || `${where} contains invalid card data.`);
  }
  return definition.fromDto(dto);
};
