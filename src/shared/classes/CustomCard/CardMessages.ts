import type { Json } from "../../types/Json";
import type {
  CardTypeId,
  FlashcardDto,
} from "@/shared/types/Card/FlashcardDto";
import type { CardViewState } from "./CardViewState";

/**
 * Messages the host sends into a custom card's iframe. Every request carries a
 * `requestId`, and the card answers with a "result" message carrying the same
 * id.
 */
export type HostToCard =
  | { type: "reset" }
  | { type: "render"; state: CardViewState }
  | { type: "createEmpty"; requestId: string }
  | { type: "emptyResponse"; requestId: string }
  | {
      type: "grade";
      requestId: string;
      data: FlashcardDto;
      response: Json;
    }
  | { type: "validate"; requestId: string; data: FlashcardDto }
  | {
      type: "migrate";
      requestId: string;
      data: FlashcardDto;
      fromVersion: string;
    };

/**
 * Messages a custom card's iframe may send out. The host validates each one and
 * ignores anything not on this list.
 */
export type CardToHost =
  | { type: "output"; payload: Json }
  | { type: "ready"; cardType: CardTypeId; version: string }
  | { type: "result"; requestId: string; ok: true; value: Json }
  | { type: "result"; requestId: string; ok: false; error: string }
  | { type: "responseChanged"; response: Json; complete: boolean }
  | { type: "dataChanged"; data: FlashcardDto }
  | { type: "submitRequested" }
  | { type: "resize"; height: number }
  | { type: "error"; message: string };
