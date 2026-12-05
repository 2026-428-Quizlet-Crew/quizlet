"use client";

import { useCallback } from "react";
import { DeckService } from "@/service";
import type { DeckInstance } from "@/shared/classes/Deck/DeckInstance";

export const useExportDeck = () =>
  useCallback(
    (deck: DeckInstance) => DeckService.getInstance().export(deck),
    [],
  );
