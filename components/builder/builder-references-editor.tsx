"use client";

import { useState } from "react";
import { ReferenceEntryForm } from "@/components/editor/editor-reference-form";
import { ReferencesEditorCard } from "@/components/editor/editor-references-card";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";
import { referenceRows, type ReferenceEditorField } from "@/lib/editor-fixture";
import { noop } from "@/lib/noop";
import type { ReferenceItem } from "@/lib/resume-schema";

/**
 * The References card, drawn from the store's references. Picking a mode updates the store, so the
 * preview and the autosave follow; the entries are kept in both modes. A row's chevron expands its
 * form, one entry at a time; which one is UI state only. "Add reference" adds an empty entry and
 * opens it. The entry list moves focus as entries open and close, and to "Add reference" when the
 * open entry is removed. The frame keys it on the store's `replacements`, so when the whole resume
 * is replaced (an import, its undo, "Start blank" or a delete) it starts over with every entry
 * collapsed, even if the new resume reuses the open entry's id. Until the saved resume is read back
 * it renders nothing: the Header card above shows the Editor pane's one loading status. Its
 * show/hide switch updates the store, so the preview and the autosave follow. Moving entries is not
 * wired yet.
 */
export function BuilderReferencesEditor() {
  const visible = useResumeStore((state) => state.resume.references.visible);
  const mode = useResumeStore((state) => state.resume.references.mode);
  const items = useResumeStore((state) => state.resume.references.items);
  const setReferencesMode = useResumeStore((state) => state.setReferencesMode);
  const addItem = useResumeStore((state) => state.addItem);
  const updateItem = useResumeStore((state) => state.updateItem);
  const removeItem = useResumeStore((state) => state.removeItem);
  const setSectionVisible = useResumeStore((state) => state.setSectionVisible);
  const hydrated = useResumeStoreHydrated();
  const [expandedId, setExpandedId] = useState<string | undefined>(undefined);
  const expandedItem = items.find((item) => item.id === expandedId);

  if (!hydrated) {
    return null;
  }

  const changeField = (id: string, field: ReferenceEditorField, value: string) => {
    const patch: Partial<Omit<ReferenceItem, "id">> = { [field]: value };
    updateItem("references", id, patch);
  };

  return (
    <ReferencesEditorCard
      visible={visible}
      mode={mode}
      rows={referenceRows(items)}
      expandedId={expandedId}
      expandedSlot={
        expandedItem && (
          <ReferenceEntryForm
            item={expandedItem}
            onFieldChange={(field, value) => changeField(expandedItem.id, field, value)}
            onCollapse={() => setExpandedId(undefined)}
            onRemove={() => {
              removeItem("references", expandedItem.id);
              setExpandedId(undefined);
            }}
            onMove={noop}
          />
        )
      }
      onToggleVisible={(next) => setSectionVisible("references", next)}
      onModeChange={setReferencesMode}
      onExpand={setExpandedId}
      onMove={noop}
      onAdd={() => setExpandedId(addItem("references"))}
    />
  );
}
