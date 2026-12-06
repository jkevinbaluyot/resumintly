"use client";

import { useLayoutEffect, useRef } from "react";
import { GripVertical, Plus, X } from "lucide-react";
import { DragHandle } from "@/components/editor/editor-drag-handle";
import { EditorInput } from "@/components/editor/editor-input";
import { removeIconButtonClass } from "@/components/editor/editor-list-row";
import { MoveButtons } from "@/components/editor/editor-move-buttons";
import { SkillChip } from "@/components/editor/editor-skill-chip";
import type { MoveDirection, SkillsEditorProps, SortableItems, SortableRowBinding } from "@/lib/editor-fixture";
import { uniqueNames } from "@/lib/unique-names";

// The chips' <ul>, drawn by the block or, when the skills are sortable, by the sortable list. Chips that don't fit wrap onto the next line.
const chipsListClass = "flex flex-wrap gap-1.5";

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
  /** Disables the up button, as on the first category. */
  moveUpDisabled?: boolean;
  /** Disables the down button, as on the last category. */
  moveDownDisabled?: boolean;
  /** Set by a sortable list: the block's node and drag transform, and props that turn the grip into a drag button. */
  sortable?: SortableRowBinding;
  /** Makes the skills draggable within the category. Without it they render as a plain list. */
  sortableSkills?: SortableItems;
};

/**
 * Moves focus after a click that adds or removes an item, once the parent has done it: the list
 * only reports the click, so the change appears on a later render.
 *
 * Call the returned `expect` from the click with "add" or "remove" and the element to focus. The
 * click is remembered with the item count until `items` next changes. If that change added an item
 * ("add") or removed one ("remove"), focus moves to the element before the change is painted. After
 * a removal it moves only when the focused control was removed with its item, so focus is never
 * taken from a control that is still there. Any other change, or a change made without the click,
 * leaves focus alone.
 */
export function useFocusAfterChange(items: readonly unknown[]) {
  const pendingRef = useRef<{ from: number; change: "add" | "remove"; target: () => HTMLElement | null | undefined } | null>(
    null,
  );

  useLayoutEffect(() => {
    const pending = pendingRef.current;
    pendingRef.current = null;
    if (!pending) return;
    const changed = pending.change === "add" ? items.length > pending.from : items.length < pending.from;
    // A focused element that is removed leaves focus on the body.
    const focusLost = document.activeElement === null || document.activeElement === document.body;
    if (changed && (pending.change === "add" || focusLost)) {
      pending.target()?.focus();
    }
  }, [items]);

  return (change: "add" | "remove", target: () => HTMLElement | null | undefined) => {
    pendingRef.current = { from: items.length, change, target };
  };
}

/**
 * A category of the Skills card, in its <ul>: a drag handle, the label input with its buttons, then the skill chips and "+ Add".
 *
 * "+ Add" focuses the new chip once it appears (see `useFocusAfterChange`). Removing a chip whose ×
 * had focus moves focus to "+ Add".
 */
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
  moveUpDisabled,
  moveDownDisabled,
  sortable,
  sortableSkills,
}: SkillCategoryBlockProps) {
  const { setNode, style, handleProps, setHandleNode } = sortable ?? {};
  const skillNames = uniqueNames(
    category.items.map(({ text }) => text),
    "skill",
  );
  const expectFocus = useFocusAfterChange(category.items);
  // On the chips' wrapper, not their <ul>: a sortable list draws its own <ul>.
  const chipsRef = useRef<HTMLDivElement>(null);
  const addSkillRef = useRef<HTMLButtonElement>(null);
  // The last chip's input: "+ Add" follows the chips in its own <li>, with no input.
  const lastChip = () => {
    const inputs = chipsRef.current?.querySelectorAll<HTMLInputElement>(":scope > ul input");
    return inputs?.[inputs.length - 1];
  };
  // A skill's chip; a sortable list passes the binding that lets it drag.
  // The list's ids are this category's skill ids, in order, so the index finds the skill.
  const renderChip = (_id: string, index: number, binding?: SortableRowBinding) => {
    const skill = category.items[index];
    return (
      <SkillChip
        key={skill.id}
        inputName={`${name} skill ${index + 1}`}
        removeName={`Remove ${skillNames[index]} from ${name}`}
        dragItemName={`${skillNames[index]} in ${name}`}
        value={skill.text}
        onChange={(text) => onSkillChange(skill.id, text)}
        onRemove={() => {
          expectFocus("remove", () => addSkillRef.current);
          onRemoveSkill(skill.id);
        }}
        sortable={binding}
      />
    );
  };
  // "+ Add" follows the chips in the same <ul>, but doesn't sort with them.
  const addChip = (
    <li>
      <button
        ref={addSkillRef}
        type="button"
        aria-label={`Add skill to ${name}`}
        onClick={() => {
          expectFocus("add", lastChip);
          onAddSkill();
        }}
        className="inline-flex h-6.5 items-center gap-0.5 rounded-full border border-dashed border-subtle/40 px-2 text-sm text-accent hover:border-subtle"
      >
        <Plus aria-hidden="true" className="size-3" />
        Add
      </button>
    </li>
  );

  return (
    <li ref={setNode} style={style} className="flex items-start gap-2">
      {/* Decorative in a plain list, where up and down move the category; a drag button, as low, in a sortable one. */}
      {handleProps ? (
        <div className="mt-2.5 flex shrink-0">
          <DragHandle itemName={name} handleProps={handleProps} setHandleNode={setHandleNode} />
        </div>
      ) : (
        <GripVertical aria-hidden="true" className="mt-2.5 size-4 shrink-0 text-subtle" />
      )}
      <div ref={chipsRef} className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <EditorInput
            type="text"
            aria-label={`Category ${position} label`}
            value={category.label}
            onChange={(event) => onLabelChange(event.target.value)}
          />
          {/* The bordered × lines up with the field edge, as in a list row. */}
          <div className="flex shrink-0 items-center gap-0.5">
            <MoveButtons itemName={name} onMove={onMove} moveUpDisabled={moveUpDisabled} moveDownDisabled={moveDownDisabled} />
            <button
              type="button"
              aria-label={`Remove category ${name}`}
              onClick={onRemove}
              className={removeIconButtonClass}
            >
              <X aria-hidden="true" className="size-4" strokeWidth={2.5} />
            </button>
          </div>
        </div>
        {sortableSkills ? (
          <sortableSkills.List
            ids={category.items.map((skill) => skill.id)}
            listClassName={chipsListClass}
            onMove={sortableSkills.onMove}
            renderItem={renderChip}
          >
            {addChip}
          </sortableSkills.List>
        ) : (
          <ul className={chipsListClass}>
            {category.items.map((skill, index) => renderChip(skill.id, index))}
            {addChip}
          </ul>
        )}
      </div>
    </li>
  );
}
