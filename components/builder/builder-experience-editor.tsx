"use client";

import { useState } from "react";
import { SortableList } from "@/components/builder/builder-sortable-list";
import { useBuilderMoveButtons } from "@/components/builder/use-builder-move-buttons";
import { ExperienceEditorCard } from "@/components/editor/editor-experience-card";
import { ExperienceEntryForm } from "@/components/editor/editor-experience-form";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";
import { experienceRows, type ExperienceEditorField, type SectionTitleRowEvents, type SortableListProps } from "@/lib/editor-fixture";
import type { ExperienceItem } from "@/lib/resume-schema";

// The sortable list for the entries, so a drag is announced as moving an experience entry.
const SortableExperienceList = (props: SortableListProps) => <SortableList {...props} itemName="experience entry" />;
// The open entry's sortable bullets, so a drag is announced as moving a bullet, with a line where it will drop.
const SortableBulletList = (props: SortableListProps) => <SortableList {...props} itemName="bullet" dropIndicator />;

/**
 * The Experience card, drawn from the store's experience entries. A row's chevron expands its form,
 * one entry at a time; which one is UI state only, so a reload starts with every entry collapsed.
 * The entry list moves focus as entries open and close, and to "Add experience" when the open entry
 * is removed. Editing a field or a bullet updates the store, so the preview, the row and the autosave
 * follow; "Add experience" appends a blank entry with one empty bullet and opens it. The frame keys
 * it on the store's `replacements`, so when the whole resume is replaced (an import, its undo,
 * "Start blank" or a delete) it starts over with every entry collapsed, even if the new resume
 * reuses the open entry's id. Until the saved resume is read back it renders nothing: the Header
 * card above shows the Editor pane's one loading status. An entry's up and down buttons, on its row
 * or its open form, move it one place, bullets and all, and dragging its handle drops it where it is
 * let go; a move made with the buttons is read out by a live region, as dnd-kit reads out a drag.
 * Its show/hide switch updates the store, so the preview and the autosave follow. The open
 * entry's bullets move one place with their up and down buttons, read out by a second live
 * region, or drop where they are let go when dragged by their handle, in a sortable list of
 * their own inside the entry's row. The section's up and down buttons report through `onMoveSection`.
 */
export function BuilderExperienceEditor({ onMoveSection }: Pick<SectionTitleRowEvents, "onMoveSection">) {
  const visible = useResumeStore((state) => state.resume.experience.visible);
  const items = useResumeStore((state) => state.resume.experience.items);
  const addItem = useResumeStore((state) => state.addItem);
  const updateItem = useResumeStore((state) => state.updateItem);
  const removeItem = useResumeStore((state) => state.removeItem);
  const addBullet = useResumeStore((state) => state.addBullet);
  const updateBullet = useResumeStore((state) => state.updateBullet);
  const removeBullet = useResumeStore((state) => state.removeBullet);
  const moveItem = useResumeStore((state) => state.moveItem);
  const setSectionVisible = useResumeStore((state) => state.setSectionVisible);
  const moveBullet = useResumeStore((state) => state.moveBullet);
  const hydrated = useResumeStoreHydrated();
  const [expandedId, setExpandedId] = useState<string | undefined>(undefined);
  const expandedItem = items.find((item) => item.id === expandedId);
  const moveEntry = (from: number, to: number) => moveItem("experience", from, to);
  const { moveStatus, onMove } = useBuilderMoveButtons(
    "experience entry",
    items.map((item) => item.id),
    moveEntry,
  );
  const moveOpenBullet = (from: number, to: number) => {
    if (expandedItem) moveBullet(expandedItem.id, from, to);
  };
  const bulletMove = useBuilderMoveButtons(
    "bullet",
    expandedItem?.bullets.map((bullet) => bullet.id) ?? [],
    moveOpenBullet,
  );

  if (!hydrated) {
    return null;
  }

  const changeField = (id: string, field: ExperienceEditorField, value: string) => {
    const patch: Partial<Omit<ExperienceItem, "id">> = { [field]: value };
    updateItem("experience", id, patch);
  };

  return (
    <>
      <ExperienceEditorCard
        visible={visible}
        rows={experienceRows(items)}
        expandedId={expandedId}
        expandedSlot={
          expandedItem && (
            <ExperienceEntryForm
              item={expandedItem}
              onFieldChange={(field, value) => changeField(expandedItem.id, field, value)}
              onBulletChange={(bulletId, text) => updateBullet(expandedItem.id, bulletId, text)}
              onAddBullet={(afterBulletId) => addBullet(expandedItem.id, afterBulletId)}
              onRemoveBullet={(bulletId) => removeBullet(expandedItem.id, bulletId)}
              onMoveBullet={bulletMove.onMove}
              onCollapse={() => setExpandedId(undefined)}
              onRemove={() => {
                removeItem("experience", expandedItem.id);
                setExpandedId(undefined);
              }}
              onMove={(direction) => onMove(expandedItem.id, direction)}
              moveUpDisabled={expandedItem === items[0]}
              moveDownDisabled={expandedItem === items.at(-1)}
              sortableBullets={{ List: SortableBulletList, onMove: moveOpenBullet }}
            />
          )
        }
        sortable={{ List: SortableExperienceList, onMove: moveEntry }}
        onToggleVisible={(next) => setSectionVisible("experience", next)}
        onMoveSection={onMoveSection}
        onExpand={setExpandedId}
        onMove={onMove}
        onAdd={() => setExpandedId(addItem("experience"))}
      />
      <p role="status" className="sr-only">
        {moveStatus}
      </p>
      <p role="status" className="sr-only">
        {bulletMove.moveStatus}
      </p>
    </>
  );
}
