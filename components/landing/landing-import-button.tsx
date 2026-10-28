"use client";

import { ArrowUpToLine } from "lucide-react";

// No-op until a later ticket wires Import JSON.
const noop = () => {};

export type LandingImportButtonProps = {
  onImport?: () => void;
};

/** The landing page's outlined Import JSON button. */
export function LandingImportButton({ onImport = noop }: LandingImportButtonProps) {
  return (
    <button
      type="button"
      onClick={onImport}
      className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface px-7 py-3 font-semibold hover:border-subtle"
    >
      <ArrowUpToLine aria-hidden="true" className="size-4" />
      Import JSON
    </button>
  );
}
