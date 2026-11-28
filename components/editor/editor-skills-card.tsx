"use client";

import { useRef } from "react";
import { Star } from "lucide-react";
import { AddButton } from "@/components/editor/editor-add-button";
import { SectionCard } from "@/components/editor/editor-section-card";
import { SkillCategoryBlock, useFocusAfterChange } from "@/components/editor/editor-skill-category";
import { categoryCount, type SkillsEditorProps } from "@/lib/editor-fixture";
import { uniqueNames } from "@/lib/unique-names";

/**
 * The Skills card of the editor: a block per category, its label then its skill chips, then "Add category".
 *
 * "Add category" focuses the new category's label once it appears. Removing a category whose ×
 * had focus moves focus to "Add category" (see `useFocusAfterChange`).
 */
export function SkillsEditorCard({
  skills,
  onToggleVisible,
  onMoveSection,
  onLabelChange,
  onSkillChange,
  onAddSkill,
  onRemoveSkill,
  onAddCategory,
  onRemoveCategory,
  onMoveCategory,
}: SkillsEditorProps) {
  const names = uniqueNames(
    skills.items.map(({ label }) => label),
    "category",
  );
  const expectFocus = useFocusAfterChange(skills.items);
  const categoriesRef = useRef<HTMLUListElement>(null);
  const addCategoryRef = useRef<HTMLButtonElement>(null);
  // The label input comes first in a category's block.
  const lastLabel = () => categoriesRef.current?.lastElementChild?.querySelector("input");

  return (
    <SectionCard
      title="Skills"
      icon={<Star aria-hidden="true" className="size-4.5 text-accent" />}
      count={categoryCount(skills.items.length)}
      visible={skills.visible}
      onToggleVisible={onToggleVisible}
      onMoveSection={onMoveSection}
    >
      {skills.items.length > 0 && (
        <ul ref={categoriesRef} className="flex flex-col gap-2">
          {skills.items.map((category, index) => (
            <SkillCategoryBlock
              key={category.id}
              category={category}
              position={index + 1}
              name={names[index]}
              onLabelChange={(label) => onLabelChange(category.id, label)}
              onSkillChange={(skillId, text) => onSkillChange(category.id, skillId, text)}
              onAddSkill={() => onAddSkill(category.id)}
              onRemoveSkill={(skillId) => onRemoveSkill(category.id, skillId)}
              onRemove={() => {
                expectFocus("remove", () => addCategoryRef.current);
                onRemoveCategory(category.id);
              }}
              onMove={(direction) => onMoveCategory(category.id, direction)}
              moveUpDisabled={index === 0}
              moveDownDisabled={index === skills.items.length - 1}
            />
          ))}
        </ul>
      )}
      <AddButton
        ref={addCategoryRef}
        label="Add category"
        onClick={() => {
          expectFocus("add", lastLabel);
          onAddCategory();
        }}
      />
    </SectionCard>
  );
}
