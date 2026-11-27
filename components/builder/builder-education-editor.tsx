"use client";

import { useState } from "react";
import { EducationEditorCard } from "@/components/editor/editor-education-card";
import { EducationEntryForm } from "@/components/editor/editor-education-form";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";
import { educationRows, type EducationEditorField } from "@/lib/editor-fixture";
import { noop } from "@/lib/noop";
import type { EducationItem } from "@/lib/resume-schema";

/**
 * The Education card, drawn from the store's education entries. A row's chevron expands its form,
 * one entry at a time; which one is UI state only, so a reload starts with every entry collapsed.
 * The entry list moves focus as entries open and close, and to "Add education" when the open entry
 * is removed. Editing a field updates the store, so the preview, the row and the autosave follow;
 * "Add education" appends a blank entry and opens it. The frame keys it on the store's
 * `replacements`, so when the whole resume is replaced (an import, its undo, "Start blank" or a
 * delete) it starts over with every entry collapsed, even if the new resume reuses the open entry's
 * id. Until the saved resume is read back it renders nothing: the Header card above shows the
 * Editor pane's one loading status. Moving entries and showing or hiding the section are not wired
 * yet.
 */
export function BuilderEducationEditor() {
  const visible = useResumeStore((state) => state.resume.education.visible);
  const items = useResumeStore((state) => state.resume.education.items);
  const addItem = useResumeStore((state) => state.addItem);
  const updateItem = useResumeStore((state) => state.updateItem);
  const removeItem = useResumeStore((state) => state.removeItem);
  const hydrated = useResumeStoreHydrated();
  const [expandedId, setExpandedId] = useState<string | undefined>(undefined);
  const expandedItem = items.find((item) => item.id === expandedId);

  if (!hydrated) {
    return null;
  }

  const changeField = (id: string, field: EducationEditorField, value: string) => {
    const patch: Partial<Omit<EducationItem, "id">> = { [field]: value };
    updateItem("education", id, patch);
  };

  return (
    <EducationEditorCard
      visible={visible}
      rows={educationRows(items)}
      expandedId={expandedId}
      expandedSlot={
        expandedItem && (
          <EducationEntryForm
            item={expandedItem}
            onFieldChange={(field, value) => changeField(expandedItem.id, field, value)}
            onCollapse={() => setExpandedId(undefined)}
            onRemove={() => {
              removeItem("education", expandedItem.id);
              setExpandedId(undefined);
            }}
            onMove={noop}
          />
        )
      }
      onToggleVisible={noop}
      onMoveSection={noop}
      onExpand={setExpandedId}
      onMove={noop}
      onAdd={() => setExpandedId(addItem("education"))}
    />
  );
}
