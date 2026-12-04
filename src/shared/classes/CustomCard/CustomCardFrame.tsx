"use client";

import { useEffect, useRef, useState } from "react";
import type { Json } from "@/shared/types/Json";
import type { FlashcardDto } from "@/shared/types/Card/FlashcardDto";
import type { CardViewState } from "./CardViewState";
import {
  CustomCardBridge,
  SANDBOX_URL,
  type CustomCardBundle,
} from "./CustomCardBridge";

interface CustomCardFrameProps {
  bundle: CustomCardBundle;
  state: CardViewState;
  onDataChange?: (data: FlashcardDto) => void;
  onResponseChange?: (response: Json, complete: boolean) => void;
  onSubmitRequest?: () => void;
  /** Compatibility with the sample's `onOutput` callback. */
  onOutput?: (payload: Json) => void;
  timeoutMs?: number;
}

export const CustomCardFrame = ({
  bundle,
  state,
  onDataChange,
  onResponseChange,
  onSubmitRequest,
  onOutput,
  timeoutMs,
}: CustomCardFrameProps) => {
  const frame = useRef<HTMLIFrameElement>(null);
  const [generation, setGeneration] = useState(0);
  const [connection, setConnection] = useState<{
    bundle: CustomCardBundle;
    generation: number;
    bridge: CustomCardBridge;
  } | null>(null);
  const [failure, setFailure] = useState<{
    bundle: CustomCardBundle;
    generation: number;
    message: string;
  } | null>(null);
  const [height, setHeight] = useState(0);
  const latest = useRef({
    state,
    onDataChange,
    onResponseChange,
    onSubmitRequest,
    onOutput,
  });

  useEffect(() => {
    latest.current = {
      state,
      onDataChange,
      onResponseChange,
      onSubmitRequest,
      onOutput,
    };
  }, [state, onDataChange, onResponseChange, onSubmitRequest, onOutput]);

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    let cancelled = false;
    const bridge = new CustomCardBridge(element, bundle, timeoutMs);
    const fail = (error: unknown) => {
      if (!cancelled)
        setFailure({
          bundle,
          generation,
          message: error instanceof Error ? error.message : String(error),
        });
    };
    const unsubscribe = bridge.subscribe((event) => {
      const current = latest.current;
      if (event.type === "error") fail(new Error(event.message));
      if (event.type === "resize")
        setHeight(Math.min(1200, Math.max(100, event.height)));
      if (event.type === "output") current.onOutput?.(event.payload);
      if (event.type === "dataChanged" && current.state.view === "edit") {
        const expected = current.state.data;
        if (
          event.data.id === expected.id &&
          event.data.cardType === expected.cardType &&
          event.data.version === expected.version
        )
          current.onDataChange?.(event.data);
      }
      if (
        event.type === "responseChanged" &&
        current.state.view === "quizFront"
      )
        current.onResponseChange?.(event.response, event.complete);
      if (
        event.type === "submitRequested" &&
        current.state.view === "quizFront"
      )
        current.onSubmitRequest?.();
    });
    void bridge.ready.then(() => {
      if (!cancelled) setConnection({ bundle, generation, bridge });
    }, fail);
    element.src = `${SANDBOX_URL}?generation=${generation}`;
    return () => {
      cancelled = true;
      unsubscribe();
      bridge.dispose();
    };
  }, [bundle, generation, timeoutMs]);

  const current =
    connection?.bundle === bundle && connection.generation === generation
      ? connection.bridge
      : null;
  const error =
    failure?.bundle === bundle && failure.generation === generation
      ? failure.message
      : null;
  useEffect(() => {
    if (!current || current.disposed) return;
    void current.send({ type: "render", state }).catch((error: unknown) =>
      setFailure({
        bundle,
        generation,
        message: error instanceof Error ? error.message : String(error),
      }),
    );
  }, [current, state, bundle, generation]);

  const minimum = Math.min(
    1200,
    Math.max(100, bundle.manifest.minHeight ?? 180),
  );
  return (
    <div className="w-full">
      {!current && !error && <p role="status">Loading custom card…</p>}
      <iframe
        ref={frame}
        title={`${bundle.manifest.label}: ${state.view}`}
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        className="block w-full border-0"
        style={{
          height: Math.max(minimum, height),
          display: error ? "none" : "block",
        }}
      />
      {error && (
        <div role="alert" className="rounded border border-red-200 p-3 text-sm">
          <p>Could not run custom card: {error}</p>
          <button
            type="button"
            onClick={() => setGeneration((value) => value + 1)}
          >
            Reload card
          </button>
        </div>
      )}
    </div>
  );
};
