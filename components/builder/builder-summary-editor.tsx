"use client";

import { SummaryEditorCard } from "@/components/editor/editor-summary-card";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";
import type { SectionTitleRowEvents } from "@/lib/editor-fixture";

/**
 * The Summary editor card, drawn from the store's resume summary. Typing in its field and its
 * show/hide switch update the store, so the preview and the autosave follow. Until the saved resume
 * is read back it renders nothing: the Header card above shows the Editor pane's one loading status.
 * Its up and down buttons report through `onMoveSection`.
 */
export function BuilderSummaryEditor({ onMoveSection }: Pick<SectionTitleRowEvents, "onMoveSection">) {
  const summary = useResumeStore((state) => state.resume.summary);
  const updateSummary = useResumeStore((state) => state.updateSummary);
  const setSectionVisible = useResumeStore((state) => state.setSectionVisible);
  const hydrated = useResumeStoreHydrated();

  if (!hydrated) {
    return null;
  }
  return (
    <SummaryEditorCard
      summary={summary}
      onToggleVisible={(next) => setSectionVisible("summary", next)}
      onMoveSection={onMoveSection}
      onSummaryChange={(text) => updateSummary({ text })}
    />
  );
}
