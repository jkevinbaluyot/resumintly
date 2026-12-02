"use client";

import { useState } from "react";
import { SortableList } from "@/components/builder/builder-sortable-list";
import { useBuilderMoveButtons } from "@/components/builder/use-builder-move-buttons";
import { EducationEditorCard } from "@/components/editor/editor-education-card";
import { EducationEntryForm } from "@/components/editor/editor-education-form";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";
import { educationRows, type EducationEditorField, type SectionTitleRowEvents, type SortableListProps } from "@/lib/editor-fixture";
import type { EducationItem } from "@/lib/resume-schema";

// The sortable list for the entries, so a drag is announced as moving an education entry.
const SortableEducationList = (props: SortableListProps) => <SortableList {...props} itemName="education entry" />;

/**
 * The Education card, drawn from the store's education entries. A row's chevron expands its form,
 * one entry at a time; which one is UI state only, so a reload starts with every entry collapsed.
 * The entry list moves focus as entries open and close, and to "Add education" when the open entry
 * is removed. Editing a field updates the store, so the preview, the row and the autosave follow;
 * "Add education" appends a blank entry and opens it. The frame keys it on the store's
 * `replacements`, so when the whole resume is replaced (an import, its undo, "Start blank" or a
 * delete) it starts over with every entry collapsed, even if the new resume reuses the open entry's
 * id. Until the saved resume is read back it renders nothing: the Header card above shows the
 * Editor pane's one loading status. An entry's up and down buttons, on its row or its open form,
 * move it one place and dragging its handle drops it where it is let go; a move made with the
 * buttons is read out by a live region, as dnd-kit reads out a drag. Its show/hide
 * switch updates the store, so the preview and the autosave follow. The section's up and down
 * buttons report through `onMoveSection`.
 */
export function BuilderEducationEditor({ onMoveSection }: Pick<SectionTitleRowEvents, "onMoveSection">) {
  const visible = useResumeStore((state) => state.resume.education.visible);
  const items = useResumeStore((state) => state.resume.education.items);
  const addItem = useResumeStore((state) => state.addItem);
  const updateItem = useResumeStore((state) => state.updateItem);
  const removeItem = useResumeStore((state) => state.removeItem);
  const moveItem = useResumeStore((state) => state.moveItem);
  const setSectionVisible = useResumeStore((state) => state.setSectionVisible);
  const hydrated = useResumeStoreHydrated();
  const [expandedId, setExpandedId] = useState<string | undefined>(undefined);
  const expandedItem = items.find((item) => item.id === expandedId);
  const moveEntry = (from: number, to: number) => moveItem("education", from, to);
  const { moveStatus, onMove } = useBuilderMoveButtons(
    "education entry",
    items.map((item) => item.id),
    moveEntry,
  );

  if (!hydrated) {
    return null;
  }

  const changeField = (id: string, field: EducationEditorField, value: string) => {
    const patch: Partial<Omit<EducationItem, "id">> = { [field]: value };
    updateItem("education", id, patch);
  };

  return (
    <>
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
              onMove={(direction) => onMove(expandedItem.id, direction)}
              moveUpDisabled={expandedItem === items[0]}
              moveDownDisabled={expandedItem === items.at(-1)}
            />
          )
        }
        sortable={{ List: SortableEducationList, onMove: moveEntry }}
        onToggleVisible={(next) => setSectionVisible("education", next)}
        onMoveSection={onMoveSection}
        onExpand={setExpandedId}
        onMove={onMove}
        onAdd={() => setExpandedId(addItem("education"))}
      />
      <p role="status" className="sr-only">
        {moveStatus}
      </p>
    </>
  );
}
