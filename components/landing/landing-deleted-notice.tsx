"use client";

import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { takeResumeDeleted } from "@/lib/deleted-notice";

/**
 * Tells the user their resume was deleted, once, after the builder sends them here. The
 * live region is always rendered, so screen readers announce the text when it arrives.
 */
export function LandingDeletedNotice() {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    // Read after hydration, so the prerendered HTML and the first render match. Only ever
    // set true: under StrictMode the second run finds the flag already taken.
    if (takeResumeDeleted()) {
      queueMicrotask(() => setShown(true));
    }
  }, []);

  return (
    <div role="status" className="flex justify-center px-4 print:hidden sm:px-6">
      {shown && (
        <div className="mt-6 flex w-full max-w-3xl items-center justify-between gap-4 rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground">
          <p>Your resume was deleted from this browser.</p>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setShown(false)}
            className="rounded-md p-1 text-muted hover:text-foreground"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}
