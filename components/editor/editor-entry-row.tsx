import type { RefCallback } from "react";
import { ChevronDown, GripVertical } from "lucide-react";
import { MoveButtons } from "@/components/editor/editor-move-buttons";
import type { EntryRow, MoveDirection } from "@/lib/editor-fixture";

export type EntryListRowProps = {
  row: EntryRow;
  /** Receives the expand chevron, so the list can return focus to it when the row collapses. */
  chevronRef?: RefCallback<HTMLButtonElement>;
  onExpand: () => void;
  onMove: (direction: MoveDirection) => void;
};

/** A collapsed entry, in a <ul>: drag handle, its text and dates, then up, down and the expand chevron. */
export function EntryListRow({ row, chevronRef, onExpand, onMove }: EntryListRowProps) {
  const name = row.name.trim() || "untitled entry";
  return (
    <li className="flex h-11 items-center gap-2 rounded-2xl border border-subtle/40 bg-surface pr-2 pl-3">
      {/* Decorative until entries can be dragged: up and down move them for now. */}
      <GripVertical aria-hidden="true" className="size-4 shrink-0 text-subtle" />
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
        <MoveButtons itemName={name} onMove={onMove} />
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
