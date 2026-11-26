"use client";

import { ReferencesEditorCard } from "@/components/editor/editor-references-card";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";
import { referenceRows } from "@/lib/editor-fixture";
import { noop } from "@/lib/noop";

/**
 * The References card, drawn from the store's references. Picking a mode updates the store, so the
 * preview and the autosave follow; the entries are kept in both modes. Until the saved resume is
 * read back it renders nothing: the Header card above shows the Editor pane's one loading status.
 * Adding, editing and removing entries, showing or hiding the section and moving entries are not
 * wired yet.
 */
export function BuilderReferencesEditor() {
  const visible = useResumeStore((state) => state.resume.references.visible);
  const mode = useResumeStore((state) => state.resume.references.mode);
  const items = useResumeStore((state) => state.resume.references.items);
  const setReferencesMode = useResumeStore((state) => state.setReferencesMode);
  const hydrated = useResumeStoreHydrated();

  if (!hydrated) {
    return null;
  }
  return (
    <ReferencesEditorCard
      visible={visible}
      mode={mode}
      rows={referenceRows(items)}
      onToggleVisible={noop}
      onModeChange={setReferencesMode}
      onExpand={noop}
      onMove={noop}
      onAdd={noop}
    />
  );
}
