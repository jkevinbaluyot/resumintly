"use client";

import { useState } from "react";
import { EducationEditorCard } from "@/components/editor/editor-education-card";
import { EducationEntryForm } from "@/components/editor/editor-education-form";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";
import { educationRows } from "@/lib/editor-fixture";
import { noop } from "@/lib/noop";

/**
 * The Education card, drawn from the store's education entries. A row's chevron expands its form,
 * one entry at a time; which one is UI state only, so a reload starts with every entry collapsed.
 * The entry list moves focus as entries open and close. Until the saved resume is read back it
 * renders nothing: the Header card above shows the Editor pane's one loading status. Editing,
 * adding, removing and moving entries, and showing or hiding the section, are not wired yet.
 */
export function BuilderEducationEditor() {
  const visible = useResumeStore((state) => state.resume.education.visible);
  const items = useResumeStore((state) => state.resume.education.items);
  const hydrated = useResumeStoreHydrated();
  const [expandedId, setExpandedId] = useState<string | undefined>(undefined);
  const expandedItem = items.find((item) => item.id === expandedId);

  if (!hydrated) {
    return null;
  }
  return (
    <EducationEditorCard
      visible={visible}
      rows={educationRows(items)}
      expandedId={expandedId}
      expandedSlot={
        expandedItem && (
          <EducationEntryForm
            item={expandedItem}
            onFieldChange={noop}
            onCollapse={() => setExpandedId(undefined)}
            onRemove={noop}
            onMove={noop}
          />
        )
      }
      onToggleVisible={noop}
      onMoveSection={noop}
      onExpand={setExpandedId}
      onMove={noop}
      onAdd={noop}
    />
  );
}
