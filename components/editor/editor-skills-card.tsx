"use client";

import { useRef } from "react";
import { Star } from "lucide-react";
import { AddButton } from "@/components/editor/editor-add-button";
import { SectionCard } from "@/components/editor/editor-section-card";
import { SkillCategoryBlock, useFocusAfterChange } from "@/components/editor/editor-skill-category";
import { categoryCount, type SkillsEditorProps, type SortableRowBinding } from "@/lib/editor-fixture";
import { uniqueNames } from "@/lib/unique-names";

// The categories' <ul>, drawn by the card or, when the categories are sortable, by the sortable list.
const categoriesListClass = "flex flex-col gap-2";

/**
 * The Skills card of the editor: a block per category, its label then its skill chips, then "Add category".
 *
 * "Add category" focuses the new category's label once it appears. Removing a category whose ×
 * had focus moves focus to "Add category" (see `useFocusAfterChange`). With `sortable`, the
 * categories render through its list, and each category's grip becomes its drag button. With
 * `sortableSkills`, each category's chips render through a list of their own, and each chip's grip becomes its drag button.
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
  sortable,
  sortableSkills,
}: SkillsEditorProps) {
  const names = uniqueNames(
    skills.items.map(({ label }) => label),
    "category",
  );
  const expectFocus = useFocusAfterChange(skills.items);
  const addCategoryRef = useRef<HTMLButtonElement>(null);
  // The categories' <ul> sits beside "Add category", whichever list draws it; the label input comes first in a block.
  const lastLabel = () =>
    addCategoryRef.current?.parentElement?.querySelector(":scope > ul")?.lastElementChild?.querySelector("input");

  // A category's block; a sortable list passes the binding that lets it drag.
  const renderCategory = (id: string, index: number, binding?: SortableRowBinding) => {
    const category = skills.items.find((candidate) => candidate.id === id);
    if (!category) return null;
    return (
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
        sortable={binding}
        sortableSkills={
          sortableSkills && { List: sortableSkills.List, onMove: (from, to) => sortableSkills.onMove(category.id, from, to) }
        }
      />
    );
  };

  return (
    <SectionCard
      title="Skills"
      icon={<Star aria-hidden="true" className="size-4.5 text-accent" />}
      count={categoryCount(skills.items.length)}
      visible={skills.visible}
      onToggleVisible={onToggleVisible}
      onMoveSection={onMoveSection}
    >
      {skills.items.length > 0 &&
        (sortable ? (
          <sortable.List
            ids={skills.items.map((category) => category.id)}
            listClassName={categoriesListClass}
            onMove={sortable.onMove}
            renderItem={renderCategory}
          />
        ) : (
          <ul className={categoriesListClass}>{skills.items.map((category, index) => renderCategory(category.id, index))}</ul>
        ))}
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
