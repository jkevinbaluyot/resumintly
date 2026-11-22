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
  // Set when an entry is expanded, so the effect below moves focus into its form once it is drawn.
  const focusFormRef = useRef(false);
  const expandedItem = exampleResume.experience.items.find((item) => item.id === expandedId);

  // Clicking a row's chevron swaps the row for its form, so the chevron is gone and focus falls to
  // the page. Once the form is drawn, put focus on its first field.
  useEffect(() => {
    if (!focusFormRef.current) return;
    focusFormRef.current = false;
    wrapperRef.current
      ?.querySelector('[aria-expanded="true"]')
      ?.closest("li")
      ?.querySelector<HTMLElement>("input, textarea")
      ?.focus();
  }, [expandedId]);

  function handleExpand(id: string) {
    focusFormRef.current = true;
    setExpandedId(id);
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
              onCollapse={() => setExpandedId(undefined)}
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
