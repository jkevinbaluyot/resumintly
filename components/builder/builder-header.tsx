import { useId, type Ref } from "react";
import Link from "next/link";
import { ArrowUpToLine, Check, Download, Ellipsis, File, Trash2 } from "lucide-react";
import type { BuilderFrameEvents, SaveStatus } from "@/lib/builder-fixture";

export type BuilderHeaderProps = Pick<
  BuilderFrameEvents,
  "onDelete" | "onImportJson" | "onExportJson" | "onExportPdf" | "onStartBlank"
> & {
  appName: string;
  saveStatus: SaveStatus;
  /** Why the last import failed, in plain words; null or absent when there is nothing to report. */
  importError?: string | null;
  /** Set to the Import JSON button, so focus can be put back on it. */
  importButtonRef?: Ref<HTMLButtonElement>;
};

const button = "inline-flex h-9 items-center gap-2 rounded-xl px-4 text-sm font-medium";
const outlined = `${button} border border-border bg-surface hover:border-subtle`;
const menuItem = "flex w-full rounded-lg px-3 py-2 text-left hover:bg-background";

/** The builder's app bar: name and credit, save status, and the resume actions. */
export function BuilderHeader({
  appName,
  saveStatus,
  importError,
  importButtonRef,
  onDelete,
  onImportJson,
  onExportJson,
  onExportPdf,
  onStartBlank,
}: BuilderHeaderProps) {
  const moreMenuId = useId();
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
        {importError ? (
          <p role="alert" className="mr-2 text-sm text-danger">
            {importError}
          </p>
        ) : null}
        {saveStatus === "pending" ? null : saveStatus === "saved" ? (
          <p className="mr-2 flex items-center gap-1.5 text-sm text-accent">
            <Check aria-hidden="true" className="size-4" />
            Saved to this browser
          </p>
        ) : saveStatus === "saving" ? (
          <p className="mr-2 text-sm text-muted">Saving…</p>
        ) : saveStatus === "unsaved" ? (
          <p className="mr-2 text-sm text-muted">Not saved yet</p>
        ) : saveStatus === "recovered" ? (
          <p role="alert" className="mr-2 text-sm text-danger">Couldn&apos;t open your saved resume. A copy is kept.</p>
        ) : (
          <p className="mr-2 text-sm text-danger">Not saved: storage unavailable</p>
        )}
        <button
          type="button"
          aria-label="Delete resume"
          onClick={onDelete}
          className={`${button} border border-danger/40 text-danger hover:bg-danger/10`}
        >
          <Trash2 aria-hidden="true" className="size-4" />
          Delete
        </button>
        <div role="separator" aria-orientation="vertical" className="mx-1 h-7 w-px bg-border" />
        <button ref={importButtonRef} type="button" onClick={onImportJson} className={outlined}>
          <ArrowUpToLine aria-hidden="true" className="size-4" />
          Import JSON
        </button>
        <button type="button" onClick={onExportJson} className={outlined}>
          <Download aria-hidden="true" className="size-4" />
          Export JSON
        </button>
        {/* Small screens print the full-size sheet, which their print dialogs handle poorly. */}
        <p className="text-xs text-muted lg:hidden">Works best on desktop</p>
        <button
          type="button"
          onClick={onExportPdf}
          className={`${button} bg-accent text-accent-foreground hover:bg-accent-strong`}
        >
          <File aria-hidden="true" className="size-4" />
          Export PDF
        </button>
        <button
          type="button"
          popoverTarget={moreMenuId}
          className="inline-flex size-9 [anchor-name:--more-menu] items-center justify-center rounded-xl border border-border bg-surface hover:border-subtle"
        >
          <Ellipsis aria-hidden="true" className="size-4" />
          <span className="sr-only">More</span>
        </button>
        {/* Native popover: opens and closes by click or keyboard, Escape and outside clicks close it.
            It hangs under the More button, wherever the header is; without anchor positioning, under the header's corner. */}
        <ul
          id={moreMenuId}
          popover="auto"
          className="fixed inset-auto top-12 right-8 m-0 mt-2 w-44 [position-anchor:--more-menu] supports-[anchor-name:--a]:top-[anchor(bottom)] supports-[anchor-name:--a]:right-[anchor(right)] rounded-xl border border-border bg-surface p-1.5 text-sm text-foreground shadow-lg"
        >
          <li>
            <button
              type="button"
              popoverTarget={moreMenuId}
              popoverTargetAction="hide"
              onClick={onStartBlank}
              className={menuItem}
            >
              Start blank
            </button>
          </li>
          <li>
            <Link href="/privacy" className={menuItem}>
              Privacy
            </Link>
          </li>
        </ul>
      </div>
    </header>
  );
}
