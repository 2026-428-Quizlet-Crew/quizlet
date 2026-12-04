"use client";

import Link from "next/link";
import { useRef, useState, type ChangeEvent } from "react";
import { useDeck } from "@/hooks/useDeck";
import type { DeckInstance } from "@/shared/classes/Deck/DeckInstance";
import { DefinitionFlashcard } from "@/shared/classes/Cards/DefinitionCard/DefinitionFlashcard";
import { ZipArchive } from "@/shared/classes/ZipArchive";
import type { ArchiveFile } from "@/shared/types/ZipImportExportInterfaces";
import type { UUID } from "@/shared/types/UUID";
import { buttonStyles } from "@/components/ui";

/**
 *  a custom card needs NAME, DESCRIPTION, LINK to code storage location
 *
 *  Custom card rendering and linked code viewing still need implementation.
 *
 *  refactoring to display custom cards instead of definition cards will require an array of
 *  custom card types to be stored alongside the deck, and a way to display the name and description
 *  of each custom card type. See Ethan for details.
 *
 *  Current implementation for demonstration purposes displays definition cards only, with
 *  the question in place of NAME and the answer in place of DESCRIPTION. The render calls for such
 *  will need to be replaced with the custom card's name and description once the refactor is complete.
 *
 */

/** Renders the selected cards and their question-answer content. */
const CustomCardManager = ({ deck }: { deck: DeckInstance }) => {
  const fileInput = useRef<HTMLInputElement>(null);
  // Persistence can later replace this state without changing the ZIP contract.
  const [imported, setImported] = useState<{
    name: string;
    files: ArchiveFile[];
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Page currently only displays Definition cards
  // TODO: shift to filtering for Custom Cards, shift to displaying code as well
  const cards = deck.cards.filter(
    (card): card is DefinitionFlashcard => card instanceof DefinitionFlashcard,
  );

  const openCode = () => {
    // TODO: Open the custom card's linked code to be viewed by the user.
  };
  const downloadZip = async (files: readonly ArchiveFile[], name: string) => {
    setBusy(true);
    setError(null);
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
      setError("Could not create the ZIP. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  const downloadCustomTemplate = () => {
    void downloadZip(
      [
        {
          path: "README.txt",
          content: new TextEncoder().encode(
            "Custom card package\n\nAdd your custom card files and ZIP them together.\n" +
              "Uploads preserve file contents and relative folder paths.\n" +
              "The custom card format and rendering are not defined yet.\n",
          ),
        },
      ],
      "custom-card-template.zip",
    );
  };
  const uploadNewCustomType = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const files = await new ZipArchive().importZip(file);
      if (files.length === 0) {
        setError(
          "This ZIP contains no files. Choose a ZIP with custom card files.",
        );
        return;
      }
      setImported({ name: file.name, files });
    } catch {
      setError(
        "Could not import the ZIP. Choose a valid, unencrypted ZIP with relative file paths.",
      );
    } finally {
      setBusy(false);
    }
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
          disabled={busy}
          onChange={uploadNewCustomType}
        />
        <button
          type="button"
          onClick={downloadCustomTemplate}
          disabled={busy}
          className={buttonStyles.secondary}
        >
          Download Custom Template
        </button>
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          disabled={busy}
          className={buttonStyles.secondary}
        >
          Upload New Custom Type
        </button>
        {imported && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void downloadZip(imported.files, imported.name)}
            className={buttonStyles.secondary}
          >
            Download Imported ZIP
          </button>
        )}
        <Link
          href={`/decks/${deck.id}/edit`}
          className={buttonStyles.secondary}
        >
          Back to Deck Editor
        </Link>
      </div>
      {busy && <p role="status">Processing ZIP…</p>}
      {error && <p role="alert">{error}</p>}
      {imported && (
        <section
          aria-label="Imported custom card files"
          className="flex flex-col gap-2"
        >
          <p role="status">
            Imported {imported.files.length} file(s) from {imported.name}.
          </p>
          <p>
            Files are kept for this visit only. Leaving this page or reloading
            clears them. Uploading another ZIP replaces them.
          </p>
          <ul className="list-inside list-disc">
            {imported.files.map((file) => (
              <li key={file.path}>
                {file.path} ({file.content.byteLength} bytes)
              </li>
            ))}
          </ul>
        </section>
      )}
      {cards.length > 0 ? (
        <ol className="flex flex-col gap-4">
          {cards.map((card) => (
            <li
              key={card.id}
              className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4"
            >
              <div>
                <h2 className="text-sm font-semibold text-slate-500">Name</h2>

                {/* TODO: switch to displaying the custom cards's name */}

                <div>{card.renderStudyFront()}</div>
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-500">
                  Description
                </h2>

                {/* TODO: switch to displaying the custom cards's description */}

                <div>{card.renderStudyBack()}</div>
              </div>
              <button
                type="button"
                onClick={openCode}
                className={buttonStyles.secondary}
              >
                View Code
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p>This deck has no Definition cards.</p>
      )}
    </section>
  );
};

/** Loads the deck by ID and renders its loading, error, or manager state. */
export const CustomCardManagerPage = ({ deckId }: { deckId: UUID }) => {
  const state = useDeck(deckId);

  if (state.status === "loading") return <p>Loading…</p>;
  if (state.status === "missing") return <p>Deck not found.</p>;
  if (state.status === "error") {
    return <p role="alert">Could not load deck: {state.message}.</p>;
  }

  return <CustomCardManager deck={state.deck} />;
};

export default CustomCardManager;
