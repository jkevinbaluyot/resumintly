"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { ReferenceEntryForm } from "@/components/editor/editor-reference-form";
import { ReferencesEditorCard } from "@/components/editor/editor-references-card";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";
import { referenceRows } from "@/lib/editor-fixture";
import { noop } from "@/lib/noop";

const ADD_LABEL = "Add reference";

/** Focuses the References card's add button, found by its text, as the card takes no ref. */
const focusAddButton = () => {
  [...document.querySelectorAll<HTMLButtonElement>("button")].find((button) => button.textContent === ADD_LABEL)?.focus();
};

/**
 * The References card, drawn from the store's references. Picking a mode updates the store, so the
 * preview and the autosave follow; the entries are kept in both modes. A row's chevron expands its
 * form, one entry at a time; which one is UI state only. "Add reference" adds an empty entry and
 * opens it. Removing the open entry moves focus to "Add reference", as its row is gone. Until the
 * saved resume is read back it renders nothing: the Header card above shows the Editor pane's one
 * loading status. Showing or hiding the section and moving entries are not wired yet.
 */
export function BuilderReferencesEditor() {
  const visible = useResumeStore((state) => state.resume.references.visible);
  const mode = useResumeStore((state) => state.resume.references.mode);
  const items = useResumeStore((state) => state.resume.references.items);
  const setReferencesMode = useResumeStore((state) => state.setReferencesMode);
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
    <ReferencesEditorCard
      visible={visible}
      mode={mode}
      rows={referenceRows(items)}
      expandedId={expandedId}
      expandedSlot={
        expandedItem && (
          <ReferenceEntryForm
            item={expandedItem}
            onFieldChange={(field, value) => updateItem("references", expandedItem.id, { [field]: value })}
            onCollapse={() => setExpandedId(undefined)}
            onRemove={() => {
              // Drawn first, so the add button is the one left to focus.
              flushSync(() => {
                removeItem("references", expandedItem.id);
                setExpandedId(undefined);
              });
              focusAddButton();
            }}
            onMove={noop}
          />
        )
      }
      onToggleVisible={noop}
      onModeChange={setReferencesMode}
      onExpand={setExpandedId}
      onMove={noop}
      onAdd={() => setExpandedId(addItem("references"))}
    />
  );
}
