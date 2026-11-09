"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LandingImportButton } from "@/components/landing/landing-import-button";
import { useResumeFilePicker } from "@/components/use-resume-file-picker";
import { stashImport } from "@/lib/resume-handoff";
import type { ImportResult } from "@/lib/resume-import";

/** The landing page's Import JSON button with its file picker: a valid file is opened in the builder, any other shows why it can't be. */
export function LandingImport() {
  const router = useRouter();
  const [importError, setImportError] = useState<string | null>(null);
  // Only the latest file chosen while the page is open is reported: an earlier one would hand over
  // a file the user replaced, and one read after the page is left would open on a later, unrelated
  // visit to the builder.
  const picker = useResumeFilePicker({ onRead: handleRead });

  /**
   * A valid resume is handed to the builder, which asks before replacing a saved one; if it can't
   * be handed over, or the file isn't a resume, the page stays and says why.
   */
  function handleRead(result: ImportResult) {
    if (!result.ok) {
      setImportError(result.error);
    } else if (stashImport(result.resume)) {
      setImportError(null);
      router.push("/builder");
    } else {
      setImportError("Couldn't open this file in the builder, because this browser isn't letting the page store it.");
    }
  }

  return (
    <>
      <LandingImportButton onImport={picker.open} />
      <input {...picker.inputProps} />
      {/* Always rendered, so the error is announced when it arrives. */}
      <p role="alert" className="max-w-sm self-center sm:basis-full text-center text-sm text-danger empty:hidden">
        {importError}
      </p>
    </>
  );
}
