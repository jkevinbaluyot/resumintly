import { ArrowUpToLine, Check, Download, Ellipsis, File, Trash2 } from "lucide-react";
import type { SaveStatus } from "@/lib/builder-fixture";

export type BuilderHeaderProps = {
  appName: string;
  saveStatus: SaveStatus;
};

const button = "inline-flex h-9 items-center gap-2 rounded-xl px-4 text-sm font-medium";
const outlined = `${button} border border-border bg-surface hover:border-subtle`;

/** The builder's app bar: name and credit, save status, and the resume actions. */
export function BuilderHeader({ appName, saveStatus }: BuilderHeaderProps) {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-6 border-b border-border bg-surface px-8 print:hidden">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="size-7 rounded-lg bg-linear-to-br from-accent to-accent-strong"
        />
        <span className="font-display text-2xl">{appName}</span>
        <a href="https://kevzz.dev" className="text-xs text-subtle hover:text-muted">
          by kevzz.dev
        </a>
      </div>
      <div className="flex items-center gap-3">
        {saveStatus === "saved" ? (
          <p className="mr-2 flex items-center gap-1.5 text-sm text-accent">
            <Check aria-hidden="true" className="size-4" />
            Saved to this browser
          </p>
        ) : (
          <p className="mr-2 text-sm text-danger">Not saved: storage unavailable</p>
        )}
        <button
          type="button"
          aria-label="Delete resume"
          className={`${button} border border-danger/40 text-danger hover:bg-danger/10`}
        >
          <Trash2 aria-hidden="true" className="size-4" />
          Delete
        </button>
        <div role="separator" aria-orientation="vertical" className="mx-1 h-7 w-px bg-border" />
        <button type="button" className={outlined}>
          <ArrowUpToLine aria-hidden="true" className="size-4" />
          Import JSON
        </button>
        <button type="button" className={outlined}>
          <Download aria-hidden="true" className="size-4" />
          Export JSON
        </button>
        <button
          type="button"
          className={`${button} bg-accent text-accent-foreground hover:bg-accent-strong`}
        >
          <File aria-hidden="true" className="size-4" />
          Export PDF
        </button>
        <button type="button" className={`${outlined} px-2.5`}>
          <Ellipsis aria-hidden="true" className="size-4" />
          <span className="sr-only">More</span>
        </button>
      </div>
    </header>
  );
}
