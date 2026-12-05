"use client";

import { useCallback } from "react";
import { DeckService } from "@/service";
import type { DeckInstance } from "@/shared/classes";

/** Returns a function that deletes a deck from wherever it is stored. */
export const useDeleteDeck = () =>
  useCallback(
    (deck: DeckInstance): Promise<void> =>
      DeckService.getInstance().delete(deck),
    [],
  );
