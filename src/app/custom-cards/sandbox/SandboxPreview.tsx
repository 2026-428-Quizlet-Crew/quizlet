"use client";

import { useEffect, useState } from "react";
import { CustomCardTypeDefinition } from "@/shared/classes/CustomCard/CustomCardTypeDefinition";
import { CustomCardFrame } from "@/shared/classes/CustomCard/CustomCardFrame";
import {
  exampleManifest,
  exampleSource,
} from "@/shared/classes/CustomCard/example";
import type { FlashcardDto } from "@/shared/types/Card/FlashcardDto";
import type { GradeResult } from "@/shared/types/Card/GradeResult";
import type { Json } from "@/shared/types/Json";
import type { CardViewState } from "@/shared/classes/CustomCard/CardViewState";
import { buttonStyles } from "@/components/ui";

const ctx = { theme: "light", seed: 1 } as const;
type Prepared = {
  definition: CustomCardTypeDefinition;
  data: FlashcardDto;
  response: Json;
  complete: boolean;
  result: GradeResult | null;
};

export default function SandboxPreview() {
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [mode, setMode] = useState<
    "edit" | "studyFront" | "studyBack" | "quiz"
  >("edit");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [output, setOutput] = useState<Json>(null);

  useEffect(() => {
    const definition = new CustomCardTypeDefinition(
      exampleManifest,
      exampleSource,
    );
    let cancelled = false;
    const initialize = async () => {
      try {
        const data = await definition.createEmpty();
        const response = await definition.fromDto(data).emptyResponse();
        if (!cancelled)
          setPrepared({
            definition,
            data,
            response,
            complete: false,
            result: null,
          });
      } catch (error) {
        if (!cancelled)
          setError(error instanceof Error ? error.message : String(error));
      }
    };
    void initialize();
    return () => {
      cancelled = true;
      definition.dispose();
    };
  }, [generation]);

  const grade = async () => {
    if (!prepared?.complete || busy) return;
    setBusy(true);
    setError(null);
    const submitted = prepared;
    try {
      const result = await prepared.definition
        .fromDto(prepared.data)
        .grade(prepared.response);
      setPrepared((current) =>
        current === submitted ? { ...current, result } : current,
      );
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };
  let state: CardViewState | null = null;
  if (prepared) {
    const base = { data: prepared.data, ctx };
    state =
      mode === "quiz"
        ? prepared.result
          ? {
              ...base,
              view: "quizBack",
              response: prepared.response,
              result: prepared.result,
            }
          : { ...base, view: "quizFront", response: prepared.response }
        : { ...base, view: mode };
  }
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Custom card sandbox</h1>
      <p>
        Try the React example in edit, study and quiz views. Uploading will
        connect to the same host later.
      </p>
      <div className="flex flex-wrap gap-2">
        {(["edit", "studyFront", "studyBack", "quiz"] as const).map((value) => (
          <button
            key={value}
            type="button"
            className={buttonStyles.secondary}
            aria-pressed={mode === value}
            disabled={busy}
            onClick={() => setMode(value)}
          >
            {value === "edit"
              ? "Edit"
              : value === "studyFront"
                ? "Study question"
                : value === "studyBack"
                  ? "Study answer"
                  : "Quiz"}
          </button>
        ))}
      </div>
      {!prepared && !error && <p role="status">Preparing custom card…</p>}
      {prepared && state && (
        <fieldset
          disabled={busy}
          className="min-w-0 rounded border border-slate-200 bg-white"
        >
          <CustomCardFrame
            bundle={prepared.definition.bundle}
            state={state}
            onDataChange={(data) =>
              setPrepared(
                (current) => current && { ...current, data, result: null },
              )
            }
            onResponseChange={(response, complete) =>
              setPrepared(
                (current) => current && { ...current, response, complete },
              )
            }
            onSubmitRequest={() => {
              void grade();
            }}
            onOutput={setOutput}
          />
        </fieldset>
      )}
      {prepared && mode === "quiz" && !prepared.result && (
        <button
          type="button"
          className={buttonStyles.primary}
          disabled={!prepared.complete || busy}
          onClick={() => {
            void grade();
          }}
        >
          {busy ? "Grading…" : "Submit"}
        </button>
      )}
      {prepared?.result && mode === "quiz" && (
        <p role="status">{prepared.result.correct ? "Correct" : "Incorrect"}</p>
      )}
      <p className="text-sm text-slate-600">
        Last event: {JSON.stringify(output)}
      </p>
      {error && <p role="alert">{error}</p>}
      <button
        type="button"
        className={buttonStyles.secondary}
        disabled={busy}
        onClick={() => {
          setPrepared(null);
          setError(null);
          setOutput(null);
          setGeneration((value) => value + 1);
        }}
      >
        Restart sandbox
      </button>
    </section>
  );
}
