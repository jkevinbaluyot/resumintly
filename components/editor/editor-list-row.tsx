import type { ReactNode } from "react";
import { X } from "lucide-react";
import { DragHandle } from "@/components/editor/editor-drag-handle";
import { MoveButtons } from "@/components/editor/editor-move-buttons";
import type { SortableRowBinding } from "@/lib/editor-fixture";

export type ListRowProps = {
  /** What the buttons call this row, such as "link 1" in "Move link 1 down". */
  itemName: string;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
  /** Disables the up button, as on the first row. */
  moveUpDisabled?: boolean;
  /** Disables the down button, as on the last row. */
  moveDownDisabled?: boolean;
  /** Tints the row while its input has focus, as the bullets of an entry do. */
  highlightFocus?: boolean;
  /** Set by a sortable list: the row's node and drag transform, and props that turn the grip into a drag button. */
  sortable?: SortableRowBinding;
  children: ReactNode;
};

// Padded past the row's edges by as much as it is padded, so the tint doesn't move the content.
const highlightClasses = " -mx-2 rounded-xl px-2 py-1 has-[input:focus]:bg-border/60";

// The drop line sits in the gap above or below the row, by the side the dragged row will drop on.
const dropLineEdge = { before: "-top-1", after: "-bottom-1" };
// The drop line runs from the content's left edge (past the 16px handle and 8px gap) to the row's right edge,
// both 8px further in when the focus tint pads the row.
const dropLineInset = { padded: "left-8 right-2", plain: "left-6 right-0" };

/** The red, bordered × that removes a row, also used by the skill categories. */
export const removeIconButtonClass =
  "inline-flex size-6 items-center justify-center rounded-lg ml-2 border border-danger text-danger-strong hover:bg-danger/10";

/** A row of an editor list, in a <ul>: drag handle, content, then the move and remove buttons. */
export function ListRow({
  itemName,
  onMoveUp,
  onMoveDown,
  onRemove,
  moveUpDisabled,
  moveDownDisabled,
  highlightFocus = false,
  sortable,
  children,
}: ListRowProps) {
  const { setNode, style, handleProps, setHandleNode, dropIndicator } = sortable ?? {};
  return (
    <li
      ref={setNode}
      style={style}
      className={`flex items-center gap-2${highlightFocus ? highlightClasses : ""}${dropIndicator ? " relative" : ""}`}
    >
      <DragHandle itemName={itemName} handleProps={handleProps} setHandleNode={setHandleNode} />
      <div className="min-w-0 flex-1">{children}</div>
      {/* The bordered × lines up with the field edge above. */}
      <div className="flex shrink-0 items-center gap-0.5">
        <MoveButtons
          itemName={itemName}
          onMove={(direction) => (direction === "up" ? onMoveUp() : onMoveDown())}
          moveUpDisabled={moveUpDisabled}
          moveDownDisabled={moveDownDisabled}
        />
        <button
          type="button"
          aria-label={`Remove ${itemName}`}
          onClick={onRemove}
          className={removeIconButtonClass}
        >
          <X aria-hidden="true" className="size-4" strokeWidth={2.5} />
        </button>
      </div>
      {dropIndicator && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute ${dropLineInset[highlightFocus ? "padded" : "plain"]} h-1 rounded-full bg-accent ${dropLineEdge[dropIndicator]}`}
        />
      )}
    </li>
  );
}
