"use client";

import { HarvardTemplate } from "@/components/harvard-template/harvard-template";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";

/**
 * The resume preview, drawn from the store's resume. Until the saved resume is read back
 * it shows a blank A4 sheet, which is also the prerendered HTML, so a saved resume never
 * flashes as the empty one.
 */
export function BuilderPreview() {
  const resume = useResumeStore((state) => state.resume);
  const hydrated = useResumeStoreHydrated();

  if (!hydrated) {
    return <div role="status" aria-busy="true" aria-label="Loading resume preview" className="h-[297mm] w-[210mm] bg-paper" />;
  }
  return <HarvardTemplate resume={resume} />;
}
