"use client";

import Link from "next/link";
import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { useDeck } from "@/hooks/useDeck";
import { useCustomCards } from "@/hooks/useCustomCards";
import type { DeckInstance } from "@/shared/classes/Deck/DeckInstance";
import { ZipArchive } from "@/shared/classes/ZipArchive";
import { parseCustomCardPackage } from "@/shared/classes/CustomCard/parseCustomCardPackage";
import {
  exampleManifest,
  exampleSource,
} from "@/shared/classes/CustomCard/example";
import type { ArchiveFile } from "@/shared/types/ZipImportExportInterfaces";
import type { UUID } from "@/shared/types/UUID";
import { buttonStyles } from "@/components/ui";

const fileText = (file: ArchiveFile) => {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(file.content);
  } catch {
    return `Binary file (${file.content.byteLength} bytes).`;
  }
};

const CustomCardFiles = ({ deckId }: { deckId: UUID }) => {
  const library = useCustomCards();
  const fileInput = useRef<HTMLInputElement>(null);
  const locked = useRef(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewedPath, setViewedPath] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const packages = useMemo(
    () =>
      library.archives
        .filter((archive) => archive.deckId === deckId)
        .map((archive) => {
          try {
            return {
              archive,
              manifest: parseCustomCardPackage(archive.files)?.manifest,
            };
          } catch {
            return { archive, manifest: undefined };
          }
        }),
    [library.archives, deckId],
  );
  const selected =
    packages.find(({ archive }) => archive.id === selectedId) ??
    packages.at(-1);
  const imported = selected?.archive;
  const warning = library.warnings.find(
    (item) => item.archiveId === imported?.id,
  );
  const viewedFile = imported?.files.find((file) => file.path === viewedPath);
  const disabled = busy || library.status !== "ready";

  const run = async (action: () => Promise<void>) => {
    if (locked.current || library.status !== "ready") return;
    locked.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error));
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  const downloadZip = (files: readonly ArchiveFile[], name: string) =>
    run(async () => {
      try {
        const zip = await new ZipArchive().exportZip(files);
        const url = URL.createObjectURL(zip);
        const link = document.createElement("a");
        link.href = url;
        link.download = name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 0);
      } catch {
        throw new Error("Could not create the ZIP. Please try again.");
      }
    });
  const downloadCustomTemplate = () => {
    const encode = (text: string) => new TextEncoder().encode(text);
    void downloadZip(
      [
        {
          path: "manifest.json",
          content: encode(JSON.stringify(exampleManifest, null, 2)),
        },
        { path: exampleManifest.entry, content: encode(exampleSource) },
        {
          path: "README.txt",
          content: encode(
            "Custom card package\n\nEdit manifest.json and card.jsx, then ZIP these files together. Choose a unique type id for a new card type. The entry is one JSX/JavaScript script defining Card and cardModule; imports/exports are not bundled. Extra files and relative paths are preserved in IndexedDB.\n",
          ),
        },
      ],
      "custom-card-template.zip",
    );
  };
  const uploadNewCustomType = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    void run(async () => {
      const archive = await library.importArchive(deckId, file);
      setSelectedId(archive.id);
      setViewedPath(null);
    });
  };

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">Custom Card Manager</h1>
      <div className="flex flex-wrap gap-2">
        <input
          ref={fileInput}
          type="file"
          accept=".zip,application/zip,application/x-zip-compressed"
          aria-label="Custom card ZIP"
          className="hidden"
          disabled={disabled}
          onChange={uploadNewCustomType}
        />
        <button
          type="button"
          onClick={downloadCustomTemplate}
          disabled={disabled}
          className={buttonStyles.secondary}
        >
          Download Custom Template
        </button>
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          disabled={disabled}
          className={buttonStyles.secondary}
        >
          Upload New Custom Type
        </button>
        {imported && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => void downloadZip(imported.files, imported.name)}
            className={buttonStyles.secondary}
          >
            Download Imported ZIP
          </button>
        )}
        <Link href={`/decks/${deckId}/edit`} className={buttonStyles.secondary}>
          Back to Deck Editor
        </Link>
      </div>
      {library.status === "loading" && (
        <p role="status">Loading saved custom card packages…</p>
      )}
      {busy && <p role="status">Processing ZIP…</p>}
      {(error || library.error) && (
        <div role="alert">
          <p>{error ?? library.error}</p>
          {library.status === "error" && (
            <button type="button" onClick={library.retry}>
              Try again
            </button>
          )}
        </div>
      )}
      {packages.length > 0 && (
        <nav
          aria-label="Saved custom card packages"
          className="flex flex-wrap gap-2"
        >
          {packages.map(({ archive, manifest }) => (
            <button
              key={archive.id}
              type="button"
              disabled={disabled}
              className={buttonStyles.secondary}
              aria-pressed={archive.id === imported?.id}
              onClick={() => {
                setSelectedId(archive.id);
                setViewedPath(null);
              }}
            >
              {manifest?.label ?? archive.name}
            </button>
          ))}
        </nav>
      )}
      {imported && (
        <section
          aria-label="Imported custom card files"
          className="flex flex-col gap-2"
        >
          <h2 className="text-lg font-semibold">
            {selected?.manifest?.label ?? imported.name}
          </h2>
          {selected?.manifest && <p>{selected.manifest.description}</p>}
          <p role="status">
            Imported {imported.files.length} file(s) from {imported.name}.
          </p>
          <p>
            Saved in this browser in IndexedDB. These files remain available
            after leaving this page or reloading.
          </p>
          {warning ? (
            <p className="text-amber-800">{warning.message}</p>
          ) : (
            <p>Card type installed and available in the deck editor.</p>
          )}
          <ul className="list-inside list-disc">
            {imported.files.map((file) => (
              <li key={file.path}>
                <button
                  type="button"
                  className="text-blue-600 hover:underline"
                  onClick={() => setViewedPath(file.path)}
                >
                  {file.path} ({file.content.byteLength} bytes)
                </button>
              </li>
            ))}
          </ul>
          {viewedFile && (
            <div>
              <h3 className="font-semibold">{viewedFile.path}</h3>
              <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded border border-slate-200 bg-white p-3 text-sm">
                {fileText(viewedFile)}
              </pre>
            </div>
          )}
        </section>
      )}
      {library.status === "ready" && packages.length === 0 && (
        <p>No custom card packages have been uploaded for this deck.</p>
      )}
    </section>
  );
};

export const CustomCardManagerPage = ({ deckId }: { deckId: UUID }) => {
  const state = useDeck(deckId);
  return (
    <>
      {state.status === "loading" && <p>Loading deck…</p>}
      {state.status === "missing" && (
        <p>Deck not found. Saved packages can still be accessed below.</p>
      )}
      {state.status === "error" && (
        <p role="alert">
          Could not load deck: {state.message}. Saved packages can still be
          accessed below.
        </p>
      )}
      <CustomCardFiles key={deckId} deckId={deckId} />
    </>
  );
};
const CustomCardManager = ({ deck }: { deck: DeckInstance }) => (
  <CustomCardFiles deckId={deck.id} />
);
export default CustomCardManager;
