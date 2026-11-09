"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { LandingImportButton } from "@/components/landing/landing-import-button";
import { stashImport } from "@/lib/resume-handoff";
import { readResumeFile } from "@/lib/resume-import";

/** The landing page's Import JSON button with its file picker: a valid file is opened in the builder, any other shows why it can't be. */
export function LandingImport() {
  const router = useRouter();
  const importInput = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);
  // Bumped for each file chosen and when the page is left, so only the latest read is acted on: an
  // earlier one would hand over a file the user replaced, and one ending after the page is left
  // would open on a later, unrelated visit to the builder.
  const readToken = useRef(0);
  useEffect(
    () => () => {
      readToken.current += 1;
    },
    [],
  );

  /** Opens the file picker for a resume file. */
  function handleImport() {
    importInput.current?.click();
  }

  /**
   * Reads the chosen file. A valid resume is handed to the builder, which asks before replacing a
   * saved one; if it can't be handed over, or the file isn't a resume, the page stays and says why.
   */
  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    // Cleared so that choosing the same file again still fires a change.
    input.value = "";
    if (!file) return;
    setImportError(null);
    const token = ++readToken.current;
    const result = await readResumeFile(file);
    if (token !== readToken.current) return;
    if (!result.ok) {
      setImportError(result.error);
    } else if (stashImport(result.resume)) {
      router.push("/builder");
    } else {
      setImportError("Couldn't open this file in the builder, because this browser isn't letting the page store it.");
    }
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
