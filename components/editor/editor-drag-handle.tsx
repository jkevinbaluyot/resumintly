import type { ButtonHTMLAttributes } from "react";
import { GripVertical } from "lucide-react";

export type DragHandleProps = {
  /** What the button calls its row, such as "link 1" in "Drag link 1". */
  itemName: string;
  /** From a sortable list's row binding. Given, they turn the grip into a drag button. */
  handleProps?: ButtonHTMLAttributes<HTMLButtonElement>;
  setHandleNode?: (node: HTMLButtonElement | null) => void;
  /** The grip icon's classes, for rows smaller than a list row, such as a skill chip. */
  gripClassName?: string;
};

/** A row's grip: decorative in a plain list, a drag button in a sortable one. */
export function DragHandle({ itemName, handleProps, setHandleNode, gripClassName = "size-4 shrink-0 text-subtle" }: DragHandleProps) {
  const grip = <GripVertical aria-hidden="true" className={gripClassName} />;
  if (!handleProps) return grip;
  return (
    // No chrome of its own, so the grip looks as in a plain list; touch-none keeps a touch drag from scrolling the page.
    // The ::after gives the small grip a 24px target (WCAG 2.5.8), so a finger can pick it up.
    <button
      {...handleProps}
      ref={setHandleNode}
      type="button"
      aria-label={`Drag ${itemName}`}
      className="relative inline-flex shrink-0 cursor-grab touch-none rounded-sm after:absolute after:top-1/2 after:left-1/2 after:size-6 after:-translate-1/2 focus-visible:outline-2 focus-visible:outline-accent"
    >
      {grip}
    </button>
  );
}
