import type { RefCallback } from "react";
import { ChevronDown } from "lucide-react";
import { DragHandle } from "@/components/editor/editor-drag-handle";
import { MoveButtons } from "@/components/editor/editor-move-buttons";
import type { EntryRow, MoveDirection, SortableRowBinding } from "@/lib/editor-fixture";

export type EntryListRowProps = {
  row: EntryRow;
  /** Receives the expand chevron, so the list can return focus to it when the row collapses. */
  chevronRef?: RefCallback<HTMLButtonElement>;
  onExpand: () => void;
  onMove: (direction: MoveDirection) => void;
  /** Disables the up button, as on the first row. */
  moveUpDisabled?: boolean;
  /** Disables the down button, as on the last row. */
  moveDownDisabled?: boolean;
  /** Set by a sortable list: the row's node and drag transform, and props that turn the grip into a drag button. */
  sortable?: SortableRowBinding;
};

/** A collapsed entry, in a <ul>: drag handle, its text and dates, then up, down and the expand chevron. */
export function EntryListRow({ row, chevronRef, onExpand, onMove, moveUpDisabled, moveDownDisabled, sortable }: EntryListRowProps) {
  const name = row.name.trim() || "untitled entry";
  const { setNode, style, handleProps, setHandleNode } = sortable ?? {};
  return (
    <li ref={setNode} style={style} className="flex h-11 items-center gap-2 rounded-2xl border border-subtle/40 bg-surface pr-2 pl-3">
      {/* Decorative in a plain list, where up and down move the entry; a drag button in a sortable one. */}
      <DragHandle itemName={name} handleProps={handleProps} setHandleNode={setHandleNode} />
      {/* Truncates before the dates do, which stay whole; the title shows the full text on hover. */}
      {row.primary ? (
        <span title={row.primary} className="min-w-0 flex-1 truncate text-sm text-foreground">
          {row.primary}
        </span>
      ) : (
        <span className="min-w-0 flex-1 truncate text-sm text-muted italic">Untitled entry</span>
      )}
      <span className="shrink-0 text-xs text-muted">{row.secondary}</span>
      <div className="ml-1 flex shrink-0 items-center gap-0.5">
        <MoveButtons itemName={name} onMove={onMove} moveUpDisabled={moveUpDisabled} moveDownDisabled={moveDownDisabled} />
        <button
          ref={chevronRef}
          type="button"
          aria-label={`Expand ${name}`}
          aria-expanded="false"
          onClick={onExpand}
          className="inline-flex size-6 items-center justify-center rounded-lg text-subtle hover:text-foreground"
        >
          <ChevronDown aria-hidden="true" className="size-4" />
        </button>
      </div>
    </li>
  );
}
