import { GripVertical, Plus, X } from "lucide-react";
import { EditorInput } from "@/components/editor/editor-input";
import { MoveButtons } from "@/components/editor/editor-move-buttons";
import { SkillChip } from "@/components/editor/editor-skill-chip";
import type { MoveDirection, SkillsEditorProps } from "@/lib/editor-fixture";
import { uniqueNames } from "@/lib/unique-names";

export type SkillCategoryBlockProps = {
  category: SkillsEditorProps["skills"]["items"][number];
  /** The category's place in the list, from 1, as in "Category 1 label". */
  position: number;
  /** What its controls call the category: its label, unique among the categories (see `uniqueNames`). */
  name: string;
  onLabelChange: (label: string) => void;
  onSkillChange: (skillId: string, text: string) => void;
  onAddSkill: () => void;
  onRemoveSkill: (skillId: string) => void;
  onRemove: () => void;
  onMove: (direction: MoveDirection) => void;
};

/** A category of the Skills card, in its <ul>: a drag handle, the label input with its buttons, then the skill chips and "+ Add". */
export function SkillCategoryBlock({
  category,
  position,
  name,
  onLabelChange,
  onSkillChange,
  onAddSkill,
  onRemoveSkill,
  onRemove,
  onMove,
}: SkillCategoryBlockProps) {
  const skillNames = uniqueNames(
    category.items.map(({ text }) => text),
    "skill",
  );
  return (
    <li className="flex items-start gap-2">
      {/* Decorative until categories can be dragged: up and down move them for now. */}
      <GripVertical aria-hidden="true" className="mt-2.5 size-4 shrink-0 text-subtle" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <EditorInput
            type="text"
            aria-label={`Category ${position} label`}
            value={category.label}
            onChange={(event) => onLabelChange(event.target.value)}
          />
          {/* The × sits past the row's edge by its own padding, as in a list row. */}
          <div className="-mr-1 flex shrink-0 items-center gap-0.5">
            <MoveButtons itemName={name} onMove={onMove} />
            <button
              type="button"
              aria-label={`Remove category ${name}`}
              onClick={onRemove}
              className="inline-flex size-6 items-center justify-center rounded-lg text-subtle hover:text-foreground"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>
        </div>
        {/* Chips that don't fit wrap onto the next line. */}
        <ul className="flex flex-wrap gap-1.5">
          {category.items.map((skill, index) => (
            <SkillChip
              key={skill.id}
              inputName={`${name} skill ${index + 1}`}
              removeName={`Remove ${skillNames[index]} from ${name}`}
              value={skill.text}
              onChange={(text) => onSkillChange(skill.id, text)}
              onRemove={() => onRemoveSkill(skill.id)}
            />
          ))}
          <li>
            <button
              type="button"
              aria-label={`Add skill to ${name}`}
              onClick={onAddSkill}
              className="inline-flex h-6.5 items-center gap-0.5 rounded-full border border-dashed border-subtle/40 px-2 text-sm text-accent hover:border-subtle"
            >
              <Plus aria-hidden="true" className="size-3" />
              Add
            </button>
          </li>
        </ul>
      </div>
    </li>
  );
}
