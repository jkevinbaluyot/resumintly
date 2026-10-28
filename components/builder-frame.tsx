"use client";

import { BuilderHeader } from "@/components/builder-header";
import { useResumeStore } from "@/components/resume-store-provider";
import { SectionRail } from "@/components/section-rail";
import { builderFrameFixture } from "@/lib/builder-fixture";
import type { BuilderFrameEvents } from "@/lib/builder-fixture";

// No-ops until later tickets wire each action.
const noop = () => {};
const handlers: Omit<BuilderFrameEvents, "onDelete"> = {
  onImportJson: noop,
  onExportJson: noop,
  onExportPdf: noop,
  onStartBlank: noop,
  onSelectSection: noop,
};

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
        onImportJson={handlers.onImportJson}
        onExportJson={handlers.onExportJson}
        onExportPdf={handlers.onExportPdf}
        onStartBlank={handlers.onStartBlank}
      />
      <div className="flex min-h-0 flex-1">
        <SectionRail
          activeSection={data.activeSection}
          onSelectSection={handlers.onSelectSection}
        />
        <main className="flex min-h-0 min-w-0 flex-1">
          <section
            aria-label="Editor"
            className="w-150 shrink-0 overflow-y-auto border-r border-border bg-dot-grid p-6"
          />
          <section aria-label="Preview" className="min-w-0 flex-1 overflow-y-auto bg-dot-grid" />
        </main>
      </div>
    </div>
  );
}
