import { Star } from "lucide-react";
import { AddButton } from "@/components/editor/editor-add-button";
import { SectionCard } from "@/components/editor/editor-section-card";
import { SkillCategoryBlock } from "@/components/editor/editor-skill-category";
import { categoryCount, type SkillsEditorProps } from "@/lib/editor-fixture";
import { uniqueNames } from "@/lib/unique-names";

/** The Skills card of the editor: a block per category, its label then its skill chips, then "Add category". */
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
        <ul className="flex flex-col gap-2">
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
              onRemove={() => onRemoveCategory(category.id)}
              onMove={(direction) => onMoveCategory(category.id, direction)}
            />
          ))}
        </ul>
      )}
      <AddButton label="Add category" onClick={onAddCategory} />
    </SectionCard>
  );
}
