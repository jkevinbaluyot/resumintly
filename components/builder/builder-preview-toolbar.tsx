import { Eye } from "lucide-react";

/** The bar above the preview: the read-only chip. */
export function BuilderPreviewToolbar() {
  return (
    <div className="flex items-center text-sm text-muted print:hidden">
      <p className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-surface px-2.5 py-1 text-xs">
        <Eye aria-hidden="true" className="size-3.5" />
        <span>
          <span className="max-lg:hidden">Read-only preview</span>
          <span className="lg:hidden">Preview</span> · A4
        </span>
      </p>
    </div>
  );
}
