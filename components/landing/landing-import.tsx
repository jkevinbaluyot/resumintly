"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { LandingImportButton } from "@/components/landing/landing-import-button";
import { readResumeFile } from "@/lib/resume-import";

/** The landing page's Import JSON button with its file picker and the error for a file that can't be imported. */
export function LandingImport() {
  const importInput = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);

  /** Opens the file picker for a resume file. */
  function handleImport() {
    importInput.current?.click();
  }

  /** Reads the chosen file and shows why it can't be imported, if it can't. */
  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    // Cleared so that choosing the same file again still fires a change.
    input.value = "";
    if (!file) return;
    setImportError(null);
    const result = await readResumeFile(file);
    if (!result.ok) setImportError(result.error);
  }

  return (
    <>
      <LandingImportButton onImport={handleImport} />
      <input
        ref={importInput}
        type="file"
        accept=".json,application/json"
        aria-label="Import JSON file"
        className="hidden"
        onChange={handleImportFile}
      />
      {/* Always rendered, so the error is announced when it arrives. */}
      <p role="alert" className="max-w-sm self-center sm:basis-full text-center text-sm text-danger empty:hidden">
        {importError}
      </p>
    </>
  );
}
