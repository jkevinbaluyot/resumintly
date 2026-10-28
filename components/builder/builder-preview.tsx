"use client";

import { HarvardTemplate } from "@/components/harvard-template/harvard-template";
import { useResumeStore } from "@/components/resume-store-provider";

/**
 * The resume preview, drawn from the store's resume. Before the saved resume is read back
 * it shows the store's empty resume, the same markup as the prerendered HTML, so hydration
 * matches without a placeholder.
 */
export function BuilderPreview() {
  const resume = useResumeStore((state) => state.resume);
  return <HarvardTemplate resume={resume} />;
}
