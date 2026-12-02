"use client";

import { SortableList } from "@/components/builder/builder-sortable-list";
import { useBuilderMoveButtons } from "@/components/builder/use-builder-move-buttons";
import { SkillsEditorCard } from "@/components/editor/editor-skills-card";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";
import type { SectionTitleRowEvents, SortableListProps } from "@/lib/editor-fixture";

// The sortable list for the categories, so a drag is announced as moving a category.
const SortableCategoryList = (props: SortableListProps) => <SortableList {...props} itemName="category" />;
// A category's sortable chips, announced as moving a skill. With the drop line, the chips stay in place during a drag:
// they differ in width and wrap, so moving them aside would stretch or overlap them.
const SortableSkillList = (props: SortableListProps) => <SortableList {...props} itemName="skill" dropIndicator />;

/**
 * The Skills editor card, drawn from the store's resume skills. "Add category" appends a category
 * with an empty label, a typed label is stored as typed and a category's remove button drops it.
 * A category's "+ Add" appends an empty skill, a typed skill is stored as typed and a chip's remove
 * button drops it. Its show/hide switch updates the store, so the preview and the autosave follow.
 * Until the saved resume is read back it renders nothing: the Header card above shows the Editor
 * pane's one loading status. A category's up and down buttons move it one place, read out by a
 * live region, and dragging its handle drops it where it is let go, as dnd-kit reads out. A skill
 * chip's handle drags it within its own category, in a sortable list of its own, so the category's
 * preview line follows. The section's up and down buttons report through `onMoveSection`.
 */
export function BuilderSkillsEditor({ onMoveSection }: Pick<SectionTitleRowEvents, "onMoveSection">) {
  const skills = useResumeStore((state) => state.resume.skills);
  const addItem = useResumeStore((state) => state.addItem);
  const updateItem = useResumeStore((state) => state.updateItem);
  const removeItem = useResumeStore((state) => state.removeItem);
  const addSkill = useResumeStore((state) => state.addSkill);
  const updateSkill = useResumeStore((state) => state.updateSkill);
  const removeSkill = useResumeStore((state) => state.removeSkill);
  const setSectionVisible = useResumeStore((state) => state.setSectionVisible);
  const moveItem = useResumeStore((state) => state.moveItem);
  const moveSkill = useResumeStore((state) => state.moveSkill);
  const hydrated = useResumeStoreHydrated();
  const moveCategory = (from: number, to: number) => moveItem("skills", from, to);
  const { moveStatus, onMove } = useBuilderMoveButtons(
    "category",
    skills.items.map((category) => category.id),
    moveCategory,
  );

  if (!hydrated) {
    return null;
  }
  return (
    <>
      <SkillsEditorCard
        skills={skills}
        sortable={{ List: SortableCategoryList, onMove: moveCategory }}
        sortableSkills={{ List: SortableSkillList, onMove: moveSkill }}
        onToggleVisible={(next) => setSectionVisible("skills", next)}
        onMoveSection={onMoveSection}
        onLabelChange={(id, label) => updateItem("skills", id, { label })}
        onSkillChange={updateSkill}
        onAddSkill={addSkill}
        onRemoveSkill={removeSkill}
        onAddCategory={() => addItem("skills")}
        onRemoveCategory={(id) => removeItem("skills", id)}
        onMoveCategory={onMove}
      />
      <p role="status" className="sr-only">
        {moveStatus}
      </p>
    </>
  );
}
