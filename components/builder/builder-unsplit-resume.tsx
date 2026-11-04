"use client";

import { BuilderResumeSheet } from "@/components/builder/builder-resume-sheet";
import { HarvardTemplate } from "@/components/harvard-template/harvard-template";
import { useResumeStore } from "@/components/resume-store-provider";

/** The store's resume on one A4 sheet, for when the paginator is loading or can't load. */
export function BuilderUnsplitResume() {
  const resume = useResumeStore((state) => state.resume);
  return (
    <BuilderResumeSheet>
      <HarvardTemplate resume={resume} />
    </BuilderResumeSheet>
  );
}
