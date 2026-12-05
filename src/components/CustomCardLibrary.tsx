"use client";

import type { ReactNode } from "react";
import { useCustomCards } from "@/hooks/useCustomCards";
import { buttonStyles } from "@/components/ui";
import Link from "next/link";

/** Keep even the new-deck editor behind restoration of the browser's installed types. */
export default function CustomCardLibrary({
  children,
}: {
  children: ReactNode;
}) {
  const library = useCustomCards();
  if (library.status === "loading")
    return (
      <p role="status" className="p-6">
        Loading custom card packages…
      </p>
    );
  if (library.status === "error")
    return (
      <div role="alert" className="flex flex-col items-start gap-3 p-6">
        <p>Could not load custom card storage: {library.error}</p>
        <button
          type="button"
          className={buttonStyles.secondary}
          onClick={library.retry}
        >
          Try again
        </button>
      </div>
    );
  return (
    <>
      {library.warnings
        .filter((warning) => warning.kind === "install-error")
        .map((warning) => {
          const archive = library.archives.find(
            (value) => value.id === warning.archiveId,
          );
          return (
            <p
              key={warning.archiveId}
              role="status"
              className="bg-amber-50 p-3 text-sm text-amber-900"
            >
              {archive?.name}: {warning.message}{" "}
              {archive && (
                <Link
                  className="underline"
                  href={`/decks/${archive.deckId}/manager`}
                >
                  Review saved files
                </Link>
              )}
            </p>
          );
        })}
      {children}
    </>
  );
}
