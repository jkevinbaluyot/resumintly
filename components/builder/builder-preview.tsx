"use client";

import dynamic from "next/dynamic";
import { BuilderPreviewBoundary } from "@/components/builder/builder-preview-boundary";
import { BuilderResumeSheet } from "@/components/builder/builder-resume-sheet";
import { HarvardTemplate } from "@/components/harvard-template/harvard-template";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";

export type BuilderPreviewProps = {
  /** Called with the number of pages each time the resume is split into pages. */
  onPageCountChange?: (pageCount: number) => void;
};

// A blank A4 sheet, shown while the saved resume or the paginator is loading.
const placeholder = (
  <div
    role="status"
    aria-busy="true"
    aria-label="Loading resume preview"
    className="h-[297mm] w-[210mm] bg-paper print:h-auto print:w-auto print:[page:resume-sheet]"
  />
);

// Paged.js needs the browser, and only the builder needs it, so it loads on the client, in its own chunk.
const BuilderPagedPreview = dynamic(
  () => import("@/components/builder/builder-paged-preview").then((loaded) => loaded.BuilderPagedPreview),
  { ssr: false, loading: () => placeholder },
);

/**
 * The resume preview, drawn from the store's resume. Until the saved resume is read back
 * it shows a blank A4 sheet, which is also the prerendered HTML, so a saved resume never
 * flashes as the empty one. If the paginator can't load (offline, or a tab left open across a
 * deploy) the resume shows unsplit, so the rest of the builder keeps working.
 */
export function BuilderPreview({ onPageCountChange }: BuilderPreviewProps) {
  const resume = useResumeStore((state) => state.resume);
  const hydrated = useResumeStoreHydrated();

  if (!hydrated) {
    return placeholder;
  }
  return (
    <BuilderPreviewBoundary
      fallback={
        <BuilderResumeSheet>
          <HarvardTemplate resume={resume} />
        </BuilderResumeSheet>
      }
    >
      <BuilderPagedPreview resume={resume} onPageCountChange={onPageCountChange} />
    </BuilderPreviewBoundary>
  );
}
