"use client";

import { SummaryEditorCard } from "@/components/editor/editor-summary-card";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";
import { noop } from "@/lib/noop";

/**
 * The Summary editor card, drawn from the store's resume summary. Typing in its field updates the
 * store, so the preview and the autosave follow, and so does its show/hide switch. Until the saved
 * resume is read back it renders nothing: the Header card above shows the Editor pane's one loading
 * status. Moving the section is not wired yet.
 */
export function BuilderSummaryEditor() {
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
      onMoveSection={noop}
      onSummaryChange={(text) => updateSummary({ text })}
    />
  );
}
