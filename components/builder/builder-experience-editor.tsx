"use client";

import { useEffect, useRef, useState } from "react";
import { ExperienceEditorCard } from "@/components/editor/editor-experience-card";
import { ExperienceEntryForm } from "@/components/editor/editor-experience-form";
import { experienceEditorFixture } from "@/lib/editor-fixture";
import { exampleResume } from "@/lib/example-resume";
import { noop } from "@/lib/noop";

/**
 * The Experience editor card, drawn from dummy data until it is wired to the store. A row's chevron
 * expands its form, one entry at a time; which one is UI state only, so a reload starts with every
 * entry collapsed. Editing, moving and adding entries are not wired yet.
 */
export function BuilderExperienceEditor() {
  const [expandedId, setExpandedId] = useState<string | undefined>(undefined);
  const wrapperRef = useRef<HTMLDivElement>(null);
  // Set when an entry is expanded or collapsed, so the effect below moves focus once the change is
  // drawn: into the opened form, or to the chevron of the row that was collapsed (by its id).
  const pendingFocusRef = useRef<{ to: "form" } | { to: "row"; id: string } | undefined>(undefined);
  const expandedItem = exampleResume.experience.items.find((item) => item.id === expandedId);

  // Expanding or collapsing swaps a row for its form or back, so the clicked chevron is gone and
  // focus falls to the page. Once the swap is drawn, put focus on the form's first field, or on the
  // collapsed row's chevron. The row is found by its position: two rows can share the same text.
  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (!pending) return;
    pendingFocusRef.current = undefined;
    if (pending.to === "form") {
      wrapperRef.current
        ?.querySelector('[aria-expanded="true"]')
        ?.closest("li")
        ?.querySelector<HTMLElement>("input, textarea")
        ?.focus();
      return;
    }
    const index = experienceEditorFixture.rows.findIndex((row) => row.id === pending.id);
    wrapperRef.current?.querySelectorAll<HTMLElement>('[aria-expanded="false"]')[index]?.focus();
  }, [expandedId]);

  function handleExpand(id: string) {
    pendingFocusRef.current = { to: "form" };
    setExpandedId(id);
  }

  function handleCollapse(id: string) {
    pendingFocusRef.current = { to: "row", id };
    setExpandedId(undefined);
  }

  return (
    // Holds the card without a box of its own, so the effect can find the expanded form in it.
    <div ref={wrapperRef} className="contents">
      <ExperienceEditorCard
        {...experienceEditorFixture}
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
