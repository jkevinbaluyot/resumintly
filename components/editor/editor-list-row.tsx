import type { ReactNode } from "react";
import { GripVertical, X } from "lucide-react";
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
  const { setNode, style, handleProps, setHandleNode } = sortable ?? {};
  const grip = <GripVertical aria-hidden="true" className="size-4 shrink-0 text-subtle" />;
  return (
    <li ref={setNode} style={style} className={`flex items-center gap-2${highlightFocus ? highlightClasses : ""}`}>
      {handleProps ? (
        // No chrome of its own, so the grip looks as in a plain list; touch-none keeps a touch drag from scrolling the page.
        <button
          {...handleProps}
          ref={setHandleNode}
          type="button"
          aria-label={`Drag ${itemName}`}
          className="inline-flex shrink-0 cursor-grab touch-none rounded-sm focus-visible:outline-2 focus-visible:outline-accent"
        >
          {grip}
        </button>
      ) : (
        grip
      )}
      <div className="min-w-0 flex-1">{children}</div>
      {/* The × sits past the row's edge by its own padding, so its icon lines up with the fields above. */}
      <div className="-mr-1 flex shrink-0 items-center gap-0.5">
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
          className="inline-flex size-6 items-center justify-center rounded-lg text-subtle hover:text-foreground"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      </div>
    </li>
  );
}
