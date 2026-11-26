"use client";

import { useState } from "react";
import { ExperienceEditorCard } from "@/components/editor/editor-experience-card";
import { ExperienceEntryForm } from "@/components/editor/editor-experience-form";
import { experienceRows } from "@/lib/editor-fixture";
import { exampleResume } from "@/lib/example-resume";
import { noop } from "@/lib/noop";

const { visible, items } = exampleResume.experience;
// Drawn from the same items the forms show, so every row has an entry behind it.
const rows = experienceRows(items);

/**
 * The Experience editor card, drawn from dummy data until it is wired to the store. A row's chevron
 * expands its form, one entry at a time; which one is UI state only, so a reload starts with every
 * entry collapsed. The entry list moves focus as entries open and close. Editing, moving and adding
 * entries are not wired yet.
 */
export function BuilderExperienceEditor() {
  const [expandedId, setExpandedId] = useState<string | undefined>(undefined);
  const expandedItem = items.find((item) => item.id === expandedId);

  return (
    <ExperienceEditorCard
      visible={visible}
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
