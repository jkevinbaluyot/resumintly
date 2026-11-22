import { EditorInput } from "@/components/editor/editor-input";
import { SkillChip } from "@/components/editor/editor-skill-chip";
import type { SkillsEditorProps } from "@/lib/editor-fixture";

export type SkillCategoryBlockProps = {
  category: SkillsEditorProps["skills"]["items"][number];
  /** The category's place in the list, from 1, as in "Category 1 label". */
  position: number;
  onLabelChange: (label: string) => void;
  onSkillChange: (index: number, text: string) => void;
};

/** A category of the Skills card, in its <ul>: the label input, then the skill chips. */
export function SkillCategoryBlock({ category, position, onLabelChange, onSkillChange }: SkillCategoryBlockProps) {
  const name = category.label.trim() || "untitled category";
  return (
    <li className="flex flex-col gap-2">
      <EditorInput
        type="text"
        aria-label={`Category ${position} label`}
        value={category.label}
        onChange={(event) => onLabelChange(event.target.value)}
      />
      {category.items.length > 0 && (
        <ul className="flex gap-1.5">
          {category.items.map((skill, index) => (
            // Skills are plain strings with no id, so their position is their key.
            <SkillChip
              key={index}
              inputName={`${name} skill ${index + 1}`}
              value={skill}
              onChange={(text) => onSkillChange(index, text)}
            />
          ))}
        </ul>
      )}
    </li>
  );
}
