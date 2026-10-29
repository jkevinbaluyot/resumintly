import { Eye } from "lucide-react";
import type { PreviewToolbarData } from "@/lib/builder-fixture";

export type BuilderPreviewToolbarProps = PreviewToolbarData;

/** The bar above the preview: the read-only chip, the page counter and the zoom. */
export function BuilderPreviewToolbar({ page, pageCount, zoom }: BuilderPreviewToolbarProps) {
  return (
    // A generic <div> can't be named, so the label needs a role.
    <div role="group" aria-label="Preview controls" className="flex items-center justify-between gap-4 text-sm text-muted">
      <p className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1">
        <Eye aria-hidden="true" className="size-4" />
        Read-only preview · A4
      </p>
      <div className="flex items-center gap-2">
        <p className="mr-2">
          Page {page} of {pageCount}
        </p>
        <p>{zoom}%</p>
      </div>
    </div>
  );
}
