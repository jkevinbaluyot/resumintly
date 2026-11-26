"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { EducationEditorCard } from "@/components/editor/editor-education-card";
import { EducationEntryForm } from "@/components/editor/editor-education-form";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";
import { educationRows } from "@/lib/editor-fixture";
import { noop } from "@/lib/noop";

const ADD_LABEL = "Add education";

/** Focuses the Education card's add button, found by its text, as the card takes no ref. */
const focusAddButton = () => {
  [...document.querySelectorAll<HTMLButtonElement>("button")].find((button) => button.textContent === ADD_LABEL)?.focus();
};

/**
 * The Education card, drawn from the store's education entries. A row's chevron expands its form,
 * one entry at a time; which one is UI state only, so a reload starts with every entry collapsed.
 * The entry list moves focus as entries open and close. Editing a field updates the store, so the
 * preview, the row and the autosave follow; "Add education" appends a blank entry and opens it.
 * Removing the open entry moves focus to "Add education", as its row is gone. Until the saved
 * resume is read back it renders nothing: the Header card above shows the Editor pane's one
 * loading status. Moving entries and showing or hiding the section are not wired yet.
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
  return (
    <EducationEditorCard
      visible={visible}
      rows={educationRows(items)}
      expandedId={expandedId}
      expandedSlot={
        expandedItem && (
          <EducationEntryForm
            item={expandedItem}
            onFieldChange={(field, value) => updateItem("education", expandedItem.id, { [field]: value })}
            onCollapse={() => setExpandedId(undefined)}
            onRemove={() => {
              // Drawn first, so the add button is the one left to focus.
              flushSync(() => {
                removeItem("education", expandedItem.id);
                setExpandedId(undefined);
              });
              focusAddButton();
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
