import { Eye, Minus, Plus } from "lucide-react";
import type { PreviewToolbarData, PreviewToolbarEvents } from "@/lib/builder-fixture";

export type BuilderPreviewToolbarProps = PreviewToolbarData & PreviewToolbarEvents;

const zoomButton =
  "max-lg:hidden inline-flex size-7 items-center justify-center rounded-full border border-border bg-surface text-foreground hover:border-subtle";

/** The bar above the preview: the read-only chip, the page counter and, from lg, the zoom controls. */
export function BuilderPreviewToolbar({ page, pageCount, zoom, onZoomIn, onZoomOut }: BuilderPreviewToolbarProps) {
  return (
    // A generic <div> can't be named, so the label needs a role.
    // On a sheet narrower than the toolbar, the zoom controls wrap under the chip, still on the right.
    <div
      role="group"
      aria-label="Preview controls"
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm text-muted print:hidden"
    >
      <p className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-surface px-2.5 py-1 text-xs">
        <Eye aria-hidden="true" className="size-3.5" />
        <span>
          <span className="max-lg:hidden">Read-only preview</span>
          <span className="lg:hidden">Preview</span> · A4
        </span>
      </p>
      <div className="ml-auto flex items-center gap-1 whitespace-nowrap">
        {pageCount !== undefined && (
          <p className="lg:mr-1.5">
            Page {page} of {pageCount}
          </p>
        )}
        <button type="button" aria-label="Zoom out" onClick={onZoomOut} className={zoomButton}>
          <Minus aria-hidden="true" className="size-3.5" />
        </button>
        {/* Announced whole, as "Zoom 76%", when the zoom changes. */}
        <p aria-live="polite" aria-atomic="true" className="max-lg:hidden">
          <span className="sr-only">Zoom </span>
          {`${zoom}%`}
        </p>
        <button type="button" aria-label="Zoom in" onClick={onZoomIn} className={zoomButton}>
          <Plus aria-hidden="true" className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
