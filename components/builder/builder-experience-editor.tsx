"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { ExperienceEditorCard } from "@/components/editor/editor-experience-card";
import { ExperienceEntryForm } from "@/components/editor/editor-experience-form";
import { experienceEditorFixture } from "@/lib/editor-fixture";
import { exampleResume } from "@/lib/example-resume";
import { noop } from "@/lib/noop";

/** A text field that can take focus: not hidden, not disabled. */
const focusableField = 'input:not([type="hidden"]):not(:disabled), textarea:not(:disabled)';

/**
 * The Experience editor card, drawn from dummy data until it is wired to the store. A row's chevron
 * expands its form, one entry at a time; which one is UI state only, so a reload starts with every
 * entry collapsed. Editing, moving and adding entries are not wired yet.
 */
export function BuilderExperienceEditor() {
  // The card and the focus moves below read the same rows, so a row's position always matches.
  const { rows } = experienceEditorFixture;
  const [expandedId, setExpandedId] = useState<string | undefined>(undefined);
  const wrapperRef = useRef<HTMLDivElement>(null);
  // Set when an entry is expanded or collapsed, so the effect below moves focus once the change is
  // drawn: into the opened entry's form, or to the collapsed entry's row chevron.
  const pendingFocusRef = useRef<{ to: "form" | "row"; id: string } | undefined>(undefined);
  const expandedItem = exampleResume.experience.items.find((item) => item.id === expandedId);

  // Expanding or collapsing swaps a row for its form or back, so the clicked chevron is gone and
  // focus falls to the page. Before the swap is painted, put focus on the form's first field, or on
  // the collapsed row's chevron. The entry's <li> is found by its row's position in the entry list
  // (the card's first <ul>), not by its text: two rows can share the same text.
  useLayoutEffect(() => {
    const pending = pendingFocusRef.current;
    pendingFocusRef.current = undefined;
    if (!pending) return;
    const index = rows.findIndex((row) => row.id === pending.id);
    const entry = wrapperRef.current?.querySelector("ul")?.children[index];
    const target =
      pending.to === "form"
        ? entry?.querySelector<HTMLElement>(focusableField)
        : entry?.querySelector<HTMLElement>('button[aria-expanded="false"]');
    target?.focus();
  }, [expandedId, rows]);

  function handleExpand(id: string) {
    // A row with no entry behind it would stay collapsed: leave the state, and focus, as they are.
    if (!exampleResume.experience.items.some((item) => item.id === id)) return;
    pendingFocusRef.current = { to: "form", id };
    setExpandedId(id);
  }

  function handleCollapse(id: string) {
    pendingFocusRef.current = { to: "row", id };
    setExpandedId(undefined);
  }

  return (
    // Holds the card without a box of its own, so the effect can find the entries in it.
    <div ref={wrapperRef} className="contents">
      <ExperienceEditorCard
        {...experienceEditorFixture}
        rows={rows}
        expandedId={expandedId}
        expandedSlot={
          expandedItem && (
            <ExperienceEntryForm
              item={expandedItem}
              onFieldChange={noop}
              onBulletChange={noop}
              onAddBullet={noop}
              onRemoveBullet={noop}
              onMoveBullet={noop}
              onCollapse={() => handleCollapse(expandedItem.id)}
              onRemove={noop}
              onMove={noop}
            />
          )
        }
        onToggleVisible={noop}
        onMoveSection={noop}
        onExpand={handleExpand}
        onMove={noop}
        onAdd={noop}
      />
    </div>
  );
}
