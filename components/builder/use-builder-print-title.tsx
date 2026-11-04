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
    // The print title and the title to go back to, while the print title is set.
    let swapped: { printed: string; original: string } | null = null;
    const applyTitle = () => {
      const printed = pdfTitle(store.getState().resume.header.fullName);
      // A second beforeprint with no afterprint would otherwise keep the print title as the original.
      swapped = { printed, original: swapped?.original ?? document.title };
      document.title = printed;
    };
    const restoreTitle = () => {
      // Any other title was set since printing began, such as by the next route, and stays.
      if (swapped?.printed === document.title) document.title = swapped.original;
      swapped = null;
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
