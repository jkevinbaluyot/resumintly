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

// Below lg the actions fill the header's second row, five equal cells with the icon over the label.
const mobileAction =
  "max-lg:row-start-2 max-lg:h-auto max-lg:min-w-0 max-lg:flex-col max-lg:justify-center max-lg:gap-1.5 max-lg:rounded-2xl max-lg:px-0 max-lg:py-2.5";
const button = `inline-flex h-9 items-center gap-2 rounded-xl px-4 text-sm font-medium ${mobileAction}`;
const outlined = `${button} border border-border bg-surface hover:border-subtle`;
// Below lg the status sits at the right end of the brand row.
const status = "mr-2 text-sm max-lg:col-span-2 max-lg:mr-0 max-lg:justify-self-end max-lg:text-right";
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
    <header className="flex h-16 shrink-0 items-center justify-between gap-6 border-b border-border bg-surface px-8 max-lg:grid max-lg:h-auto max-lg:grid-cols-5 max-lg:gap-x-2 max-lg:gap-y-4 max-lg:p-4 print:hidden">
      <div className="flex items-center gap-3 max-lg:col-span-3 max-lg:min-w-0">
        <span
          aria-hidden="true"
          className="size-7 rounded-lg bg-linear-to-br from-accent to-accent-strong"
        />
        <span className="font-display text-2xl">{appName}</span>
        <a href="https://kevzz.dev" className="text-xs text-subtle hover:text-muted">
          by kevzz.dev
        </a>
      </div>
      <div className="flex items-center gap-3 max-lg:contents">
        {importError ? (
          <p role="alert" className="mr-2 text-sm text-danger max-lg:order-last max-lg:col-span-5 max-lg:mr-0">
            {importError}
          </p>
        ) : null}
        {saveStatus === "pending" ? null : saveStatus === "saved" ? (
          <p
            className={`${status} flex items-center gap-1.5 text-accent max-lg:rounded-full max-lg:border max-lg:border-accent/40 max-lg:bg-accent/10 max-lg:px-3 max-lg:py-1`}
          >
            <Check aria-hidden="true" className="size-4" />
            <span>Saved<span className="max-lg:hidden"> to this browser</span></span>
          </p>
        ) : saveStatus === "saving" ? (
          <p className={`${status} text-muted`}>Saving…</p>
        ) : saveStatus === "unsaved" ? (
          <p className={`${status} text-muted`}>Not saved yet</p>
        ) : saveStatus === "recovered" ? (
          <p role="alert" className={`${status} text-danger`}>Couldn&apos;t open your saved resume. A copy is kept.</p>
        ) : (
          <p className={`${status} text-danger`}>Not saved: storage unavailable</p>
        )}
        <button
          type="button"
          aria-label="Delete resume"
          onClick={onDelete}
          className={`${button} border border-danger/40 text-danger hover:bg-danger/10`}
        >
          <Trash2 aria-hidden="true" className="size-4 max-lg:size-5" />
          Delete
        </button>
        <div role="separator" aria-orientation="vertical" className="mx-1 h-7 w-px bg-border max-lg:hidden" />
        <button
          ref={importButtonRef}
          type="button"
          aria-label="Import JSON"
          onClick={onImportJson}
          className={outlined}
        >
          <ArrowUpToLine aria-hidden="true" className="size-4 max-lg:size-5" />
          <span>Import<span className="max-lg:hidden"> JSON</span></span>
        </button>
        <button type="button" aria-label="Export JSON" onClick={onExportJson} className={outlined}>
          <Download aria-hidden="true" className="size-4 max-lg:size-5" />
          <span>Export<span className="max-lg:hidden"> JSON</span></span>
        </button>
        <button
          type="button"
          aria-label="Export PDF"
          onClick={onExportPdf}
          className={`${button} bg-accent text-accent-foreground hover:bg-accent-strong`}
        >
          <File aria-hidden="true" className="size-4 max-lg:size-5" />
          <span>
            <span className="max-lg:hidden">Export </span>PDF
          </span>
        </button>
        <button
          type="button"
          popoverTarget={moreMenuId}
          className={`inline-flex size-9 [anchor-name:--more-menu] items-center justify-center rounded-xl border border-border bg-surface text-sm font-medium hover:border-subtle max-lg:size-auto ${mobileAction}`}
        >
          <Ellipsis aria-hidden="true" className="size-4 max-lg:size-5" />
          <span className="lg:sr-only">More</span>
        </button>
        {/* Native popover: opens and closes by click or keyboard, Escape and outside clicks close it.
            It hangs under the More button, wherever the header is; without anchor positioning, under the header's corner. */}
        <ul
          id={moreMenuId}
          popover="auto"
          className="fixed inset-auto top-12 right-8 m-0 max-lg:not-supports-[anchor-name:--a]:top-36 max-lg:not-supports-[anchor-name:--a]:right-4 mt-2 w-44 [position-anchor:--more-menu] supports-[anchor-name:--a]:top-[anchor(bottom)] supports-[anchor-name:--a]:right-[anchor(right)] rounded-xl border border-border bg-surface p-1.5 text-sm text-foreground shadow-lg"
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
