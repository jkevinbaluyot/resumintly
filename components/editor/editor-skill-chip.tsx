import { X } from "lucide-react";
import { DragHandle } from "@/components/editor/editor-drag-handle";
import type { SortableRowBinding } from "@/lib/editor-fixture";

export type SkillChipProps = {
  /** What the chip's input is called, such as "Languages skill 1". */
  inputName: string;
  /** What the chip's remove button is called, such as "Remove TypeScript from Languages". */
  removeName: string;
  /** What the chip's drag button calls it, such as "TypeScript in Languages" in "Drag TypeScript in Languages". */
  dragItemName: string;
  value: string;
  onChange: (text: string) => void;
  onRemove: () => void;
  /** Set by a sortable list: the chip's node and drag transform, and props that turn the grip into a drag button. */
  sortable?: SortableRowBinding;
};

/** A skill of a category, in its <ul>: a small pill with a drag handle, the skill's input and a remove button. */
export function SkillChip({ inputName, removeName, dragItemName, value, onChange, onRemove, sortable }: SkillChipProps) {
  const { setNode, style, handleProps, setHandleNode, dropIndicator } = sortable ?? {};
  return (
    <li
      ref={setNode}
      style={style}
      className={`inline-flex h-6.5 items-center gap-0.5 rounded-full bg-accent/15 pr-px pl-2 text-sm text-accent${dropIndicator ? " relative" : ""}`}
    >
      {/* A smaller grip than a list row's, to fit the pill. */}
      <DragHandle
        itemName={dragItemName}
        handleProps={handleProps}
        setHandleNode={setHandleNode}
        gripClassName="size-3 shrink-0 text-accent/70"
      />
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
      {/* The drop line, upright in the 6px gap before or after the chip, by the side the dragged chip will drop on. */}
      {dropIndicator && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 w-1 rounded-full bg-accent ${dropIndicator === "before" ? "-left-1.25" : "-right-1.25"}`}
        />
      )}
    </li>
  );
}
