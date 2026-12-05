import type { Json } from "@/shared/types/Json";
import type { FlashcardDto } from "@/shared/types/Card/FlashcardDto";
import type { GradeResult } from "@/shared/types/Card/GradeResult";
import type { ValidationIssue } from "@/shared/types/Card/ValidationIssue";

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const isJson = (value: unknown, depth = 0): value is Json => {
  if (depth > 64) return false;
  if (value === null || typeof value === "string" || typeof value === "boolean")
    return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value))
    return value.every((item) => isJson(item, depth + 1));
  return (
    isRecord(value) &&
    (Object.getPrototypeOf(value) === Object.prototype ||
      Object.getPrototypeOf(value) === null) &&
    Object.values(value).every(
      (item) => item === undefined || isJson(item, depth + 1),
    )
  );
};

export const isCardDto = (value: unknown): value is FlashcardDto =>
  isRecord(value) &&
  typeof value.id === "string" &&
  value.id.length > 0 &&
  typeof value.cardType === "string" &&
  typeof value.version === "string" &&
  Object.hasOwn(value, "question") &&
  isJson(value.question) &&
  Object.hasOwn(value, "answer") &&
  isJson(value.answer);

export const isGradeResult = (value: unknown): value is GradeResult =>
  isRecord(value) &&
  typeof value.correct === "boolean" &&
  typeof value.score === "number" &&
  Number.isFinite(value.score) &&
  (value.maxScore === undefined ||
    (typeof value.maxScore === "number" &&
      Number.isFinite(value.maxScore) &&
      value.maxScore > 0 &&
      value.score >= 0 &&
      value.score <= value.maxScore)) &&
  (value.feedback === undefined || typeof value.feedback === "string") &&
  (value.parts === undefined ||
    (Array.isArray(value.parts) &&
      value.parts.every(
        (part) =>
          isRecord(part) &&
          typeof part.correct === "boolean" &&
          (part.expected === undefined || typeof part.expected === "string"),
      )));

export const isValidationIssues = (
  value: unknown,
): value is ValidationIssue[] =>
  Array.isArray(value) &&
  value.every(
    (issue) =>
      isRecord(issue) &&
      typeof issue.field === "string" &&
      typeof issue.message === "string",
  );
