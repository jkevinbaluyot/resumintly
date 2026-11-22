import { Star } from "lucide-react";
import { SectionCard } from "@/components/editor/editor-section-card";
import { SkillCategoryBlock } from "@/components/editor/editor-skill-category";
import { categoryCount, type SkillsEditorProps } from "@/lib/editor-fixture";

/** The Skills card of the editor: a block per category, its label then its skill chips. */
export function SkillsEditorCard({
  skills,
  onToggleVisible,
  onMoveSection,
  onLabelChange,
  onSkillChange,
}: SkillsEditorProps) {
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
        <ul className="flex flex-col gap-3">
          {skills.items.map((category, index) => (
            <SkillCategoryBlock
              key={category.id}
              category={category}
              position={index + 1}
              onLabelChange={(label) => onLabelChange(category.id, label)}
              onSkillChange={(skillIndex, text) => onSkillChange(category.id, skillIndex, text)}
            />
          ))}
        </ul>
      )}
    </SectionCard>
  );
}
