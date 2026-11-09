import type { ReactNode } from "react";
import { ChevronDown, ChevronUp, GripVertical, X } from "lucide-react";

export type ListRowProps = {
  /** What the buttons call this row, such as "link 1" in "Move link 1 down". */
  itemName: string;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
  children: ReactNode;
};

/** The style of the up and down buttons, shared with the section title row. */
export const moveButton =
  "inline-flex size-6 items-center justify-center rounded-lg border border-subtle/40 text-muted hover:border-subtle hover:text-foreground";

/** A row of an editor list, in a <ul>: drag handle, content, then the move and remove buttons. */
export function ListRow({ itemName, onMoveUp, onMoveDown, onRemove, children }: ListRowProps) {
  return (
    <li className="flex items-center gap-2">
      <GripVertical aria-hidden="true" className="size-4 shrink-0 text-subtle" />
      <div className="min-w-0 flex-1">{children}</div>
      {/* The × sits past the row's edge by its own padding, so its icon lines up with the fields above. */}
      <div className="-mr-1 flex shrink-0 items-center gap-0.5">
        <button type="button" aria-label={`Move ${itemName} up`} onClick={onMoveUp} className={moveButton}>
          <ChevronUp aria-hidden="true" className="size-3.5" />
        </button>
        <button type="button" aria-label={`Move ${itemName} down`} onClick={onMoveDown} className={moveButton}>
          <ChevronDown aria-hidden="true" className="size-3.5" />
        </button>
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
