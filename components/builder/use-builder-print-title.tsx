"use client";

import { useEffect } from "react";
import { useResumeStoreApi } from "@/components/resume-store-provider";
import { pdfTitle } from "@/lib/pdf-title";

/**
 * Titles the document after the full name while printing, whether from Export PDF or Ctrl+P,
 * as Save as PDF suggests the title as the file name.
 */
export function useBuilderPrintTitle() {
  const store = useResumeStoreApi();

  useEffect(() => {
    // The title to go back to, while the print title is set.
    let original: string | null = null;
    const applyTitle = () => {
      // A second beforeprint with no afterprint would otherwise keep the print title as the original.
      original ??= document.title;
      document.title = pdfTitle(store.getState().resume.header.fullName);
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
  }, [store]);
}
