"use client";

import { BuilderHeader } from "@/components/builder/builder-header";
import { SectionRail } from "@/components/builder/section-rail";
import { HarvardTemplate } from "@/components/harvard-template/harvard-template";
import { useResumeStore } from "@/components/resume-store-provider";
import { builderFrameFixture } from "@/lib/builder-fixture";
import { harvardResumeFixture } from "@/lib/harvard-fixture";

// No-op until later tickets wire each action.
const noop = () => {};

/** The builder's frame: section rail, then the editor and preview panes, each scrolling on its own. */
export function BuilderFrame() {
  const data = builderFrameFixture;
  const clearResume = useResumeStore((state) => state.clearResume);

  /** Deletes the resume from this browser, after the user confirms. */
  function handleDelete() {
    if (window.confirm("Delete your resume from this browser? This can't be undone.")) {
      clearResume();
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <BuilderHeader
        appName={data.appName}
        saveStatus={data.saveStatus}
        onDelete={handleDelete}
        onImportJson={noop}
        onExportJson={noop}
        onExportPdf={noop}
        onStartBlank={noop}
      />
      <div className="flex min-h-0 flex-1">
        <SectionRail activeSection={data.activeSection} onSelectSection={noop} />
        <main className="flex min-h-0 min-w-0 flex-1">
          <section
            aria-label="Editor"
            className="w-150 shrink-0 overflow-y-auto border-r border-border bg-dot-grid p-6"
          />
          <section aria-label="Preview" className="min-w-0 flex-1 overflow-y-auto bg-dot-grid">
            {/* Shown at the design's 76% until the zoom control is built. */}
            <div className="flex justify-center px-6 pt-14 pb-10">
              <div className="[zoom:0.76] print:[zoom:1]">
                <HarvardTemplate resume={harvardResumeFixture} />
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
