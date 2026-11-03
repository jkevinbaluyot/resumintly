"use client";

import { useEffect, useEffectEvent } from "react";
import { useResumeStore } from "@/components/resume-store-provider";
import { pdfTitle } from "@/lib/pdf-title";

/**
 * Titles the document after the full name while printing, whether from Export PDF or Ctrl+P,
 * as Save as PDF suggests the title as the file name. Renders nothing, as any node here could
 * start a blank printed page, and on its own so name edits don't re-render the frame.
 */
export function BuilderPrintTitle() {
  const fullName = useResumeStore((state) => state.resume.header.fullName);
  // The latest name when printing starts, so an edit doesn't re-subscribe the listeners.
  const printTitle = useEffectEvent(() => pdfTitle(fullName));

  useEffect(() => {
    // The title to go back to, while the print title is set.
    let original: string | null = null;
    const applyTitle = () => {
      // A second beforeprint with no afterprint would otherwise keep the print title as the original.
      original ??= document.title;
      document.title = printTitle();
    };
    const restoreTitle = () => {
      if (original === null) return;
      document.title = original;
      original = null;
    };
    window.addEventListener("beforeprint", applyTitle);
    window.addEventListener("afterprint", restoreTitle);
    return () => {
      window.removeEventListener("beforeprint", applyTitle);
      window.removeEventListener("afterprint", restoreTitle);
      // Leaving mid-print: afterprint would no longer reach this listener.
      restoreTitle();
    };
  }, []);

  return null;
}
