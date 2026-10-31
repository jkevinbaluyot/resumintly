"use client";

import dynamic from "next/dynamic";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";

// A blank A4 sheet, shown while the saved resume or the paginator is loading.
const placeholder = (
  <div role="status" aria-busy="true" aria-label="Loading resume preview" className="h-[297mm] w-[210mm] bg-paper" />
);

// Paged.js needs the browser, and only the builder needs it, so it loads on the client, in its own chunk.
const BuilderPagedPreview = dynamic(
  () => import("@/components/builder/builder-paged-preview").then((loaded) => loaded.BuilderPagedPreview),
  { ssr: false, loading: () => placeholder },
);

/**
 * The resume preview, drawn from the store's resume. Until the saved resume is read back
 * it shows a blank A4 sheet, which is also the prerendered HTML, so a saved resume never
 * flashes as the empty one.
 */
export function BuilderPreview() {
  const resume = useResumeStore((state) => state.resume);
  const hydrated = useResumeStoreHydrated();

  if (!hydrated) {
    return placeholder;
  }
  return <BuilderPagedPreview resume={resume} />;
}
