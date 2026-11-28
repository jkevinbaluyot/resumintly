"use client";

import { useBuilderMoveButtons } from "@/components/builder/use-builder-move-buttons";
import { SkillsEditorCard } from "@/components/editor/editor-skills-card";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";
import { noop } from "@/lib/noop";

/**
 * The Skills editor card, drawn from the store's resume skills. "Add category" appends a category
 * with an empty label, a typed label is stored as typed and a category's remove button drops it.
 * A category's "+ Add" appends an empty skill, a typed skill is stored as typed and a chip's remove
 * button drops it. Its show/hide switch updates the store, so the preview and the autosave follow.
 * Until the saved resume is read back it renders nothing: the Header card above shows the Editor
 * pane's one loading status. A category's up and down buttons move it one place, read out by a
 * live region. Moving the section is not wired yet.
 */
export function BuilderSkillsEditor() {
  const skills = useResumeStore((state) => state.resume.skills);
  const addItem = useResumeStore((state) => state.addItem);
  const updateItem = useResumeStore((state) => state.updateItem);
  const removeItem = useResumeStore((state) => state.removeItem);
  const addSkill = useResumeStore((state) => state.addSkill);
  const updateSkill = useResumeStore((state) => state.updateSkill);
  const removeSkill = useResumeStore((state) => state.removeSkill);
  const setSectionVisible = useResumeStore((state) => state.setSectionVisible);
  const moveItem = useResumeStore((state) => state.moveItem);
  const hydrated = useResumeStoreHydrated();
  const { moveStatus, onMove } = useBuilderMoveButtons(
    "category",
    skills.items.map((category) => category.id),
    (from, to) => moveItem("skills", from, to),
  );

  if (!hydrated) {
    return null;
  }
  return (
    <>
      <SkillsEditorCard
        skills={skills}
        onToggleVisible={(next) => setSectionVisible("skills", next)}
        onMoveSection={noop}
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
