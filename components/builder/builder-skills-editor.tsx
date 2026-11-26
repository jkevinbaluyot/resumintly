"use client";

import { SkillsEditorCard } from "@/components/editor/editor-skills-card";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";
import { noop } from "@/lib/noop";

/**
 * The Skills editor card, drawn from the store's resume skills. "Add category" appends a category
 * with an empty label, a typed label is stored as typed and a category's remove button drops it.
 * Until the saved resume is read back it renders nothing: the Header card above shows the Editor
 * pane's one loading status. Editing skills, showing or hiding and moving the section or its
 * categories are not wired yet.
 */
export function BuilderSkillsEditor() {
  const skills = useResumeStore((state) => state.resume.skills);
  const addItem = useResumeStore((state) => state.addItem);
  const updateItem = useResumeStore((state) => state.updateItem);
  const removeItem = useResumeStore((state) => state.removeItem);
  const hydrated = useResumeStoreHydrated();

  if (!hydrated) {
    return null;
  }
  return (
    <SkillsEditorCard
      skills={skills}
      onToggleVisible={noop}
      onMoveSection={noop}
      onLabelChange={(id, label) => updateItem("skills", id, { label })}
      onSkillChange={noop}
      onAddSkill={noop}
      onRemoveSkill={noop}
      onAddCategory={() => addItem("skills")}
      onRemoveCategory={(id) => removeItem("skills", id)}
      onMoveCategory={noop}
    />
  );
}
