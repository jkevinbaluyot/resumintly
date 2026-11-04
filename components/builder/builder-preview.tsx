"use client";

import dynamic from "next/dynamic";
import { BuilderPreviewBoundary } from "@/components/builder/builder-preview-boundary";
import { BuilderUnsplitResume } from "@/components/builder/builder-unsplit-resume";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";

export type BuilderPreviewProps = {
  /** Called with the number of pages each time the resume is split into pages, and with undefined after a split fails, to hide the counter. */
  onPageCountChange?: (pageCount: number | undefined) => void;
};

// A blank A4 sheet, shown while the saved resume is read back.
const placeholder = (
  <div
    role="status"
    aria-busy="true"
    aria-label="Loading resume preview"
    className="h-[297mm] w-[210mm] bg-paper print:h-auto print:w-auto print:[page:resume-sheet]"
  />
);

// Paged.js needs the browser, and only the builder needs it, so it loads on the client, in its own chunk.
// Only rendered once the saved resume is read back, so the resume can show, and print, while it loads.
const BuilderPagedPreview = dynamic(
  () => import("@/components/builder/builder-paged-preview").then((loaded) => loaded.BuilderPagedPreview),
  { ssr: false, loading: () => <BuilderUnsplitResume /> },
);

/**
 * The resume preview, drawn from the store's resume. Until the saved resume is read back
 * it shows a blank A4 sheet, which is also the prerendered HTML, so a saved resume never
 * flashes as the empty one. While the paginator loads the resume shows unsplit, and so it does
 * if the paginator can't load (offline, or a tab left open across a deploy), so the rest of the
 * builder keeps working.
 */
export function BuilderPreview({ onPageCountChange }: BuilderPreviewProps) {
  const resume = useResumeStore((state) => state.resume);
  const hydrated = useResumeStoreHydrated();

  if (!hydrated) {
    return placeholder;
  }
  return (
    <BuilderPreviewBoundary fallback={<BuilderUnsplitResume />}>
      <BuilderPagedPreview resume={resume} onPageCountChange={onPageCountChange} />
    </BuilderPreviewBoundary>
  );
}
