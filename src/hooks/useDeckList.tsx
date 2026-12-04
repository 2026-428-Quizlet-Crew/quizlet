"use client";

import { useCallback, useEffect, useState } from "react";
import { DeckService } from "@/service";
import type { DeckInstance } from "@/shared/classes";
import { useDeckVersion } from "./useDeckVersion";

export const useDeckList = () => {
  const version = useDeckVersion();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    version: number;
    attempt: number;
    decks: DeckInstance[] | null;
    error: string | null;
  } | null>(null);
  const retry = useCallback(() => setAttempt((current) => current + 1), []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const decks = await DeckService.getInstance().list();
        if (!cancelled) setResult({ version, attempt, decks, error: null });
      } catch (error) {
        if (!cancelled)
          setResult({
            version,
            attempt,
            decks: null,
            error: error instanceof Error ? error.message : String(error),
          });
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [version, attempt]);

  const current =
    result?.version === version && result.attempt === attempt ? result : null;
  return {
    decks: current?.decks ?? null,
    error: current?.error ?? null,
    retry,
  };
};
