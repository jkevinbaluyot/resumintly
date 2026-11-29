import { GripVertical, X } from "lucide-react";
import type { SortableRowBinding } from "@/lib/editor-fixture";

export type SkillChipProps = {
  /** What the chip's input is called, such as "Languages skill 1". */
  inputName: string;
  /** What the chip's remove button is called, such as "Remove TypeScript from Languages". */
  removeName: string;
  /** What the chip's drag button is called, such as "Drag TypeScript in Languages", in a sortable list. */
  dragName: string;
  value: string;
  onChange: (text: string) => void;
  onRemove: () => void;
  /** Set by a sortable list: the chip's node and drag transform, and props that turn the grip into a drag button. */
  sortable?: SortableRowBinding;
};

/** A skill of a category, in its <ul>: a small pill with a drag handle, the skill's input and a remove button. */
export function SkillChip({ inputName, removeName, dragName, value, onChange, onRemove, sortable }: SkillChipProps) {
  const { setNode, style, handleProps, setHandleNode } = sortable ?? {};
  const grip = <GripVertical aria-hidden="true" className="size-3 shrink-0 text-accent/70" />;
  return (
    <li ref={setNode} style={style} className="inline-flex h-6.5 items-center gap-0.5 rounded-full bg-accent/15 pr-px pl-2 text-sm text-accent">
      {/* Decorative in a plain list; in a sortable one, a drag button with no chrome of its own, as a row's DragHandle. */}
      {handleProps ? (
        <button
          {...handleProps}
          ref={setHandleNode}
          type="button"
          aria-label={dragName}
          className="inline-flex shrink-0 cursor-grab touch-none rounded-sm focus-visible:outline-2 focus-visible:outline-accent"
        >
          {grip}
        </button>
      ) : (
        grip
      )}
      {/* Sized to its text; `size` does it in browsers without field-sizing, and keeps an empty chip a character wide. */}
      <input
        type="text"
        aria-label={inputName}
        value={value}
        size={Math.max(value.length, 1)}
        onChange={(event) => onChange(event.target.value)}
        className="field-sizing-content min-w-2 bg-transparent text-accent outline-none"
      />
      {/* A 24 px target (WCAG 2.5.8) around the small ×: it fills the pill's height, so the pill needs no right padding. */}
      <button
        type="button"
        aria-label={removeName}
        onClick={onRemove}
        className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-accent/70 hover:text-foreground"
      >
        <X aria-hidden="true" className="size-3" />
      </button>
    </li>
  );
}
