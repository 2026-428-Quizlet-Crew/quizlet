"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { CustomCardService } from "@/service";

export const useCustomCards = () => {
  const service = CustomCardService.getInstance();
  const state = useSyncExternalStore(
    service.subscribe,
    service.getSnapshot,
    service.getServerSnapshot,
  );
  useEffect(() => {
    void service.ready().catch(() => {});
  }, [service]);
  const retry = useCallback(() => {
    void service.ready().catch(() => {});
  }, [service]);
  const importArchive = useCallback(
    (deckId: string, file: File) => service.importArchive(deckId, file),
    [service],
  );
  return { ...state, retry, importArchive };
};
