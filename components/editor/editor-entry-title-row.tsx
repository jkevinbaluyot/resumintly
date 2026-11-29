import { ChevronUp, GripVertical, X } from "lucide-react";
import { MoveButtons } from "@/components/editor/editor-move-buttons";
import type { MoveDirection } from "@/lib/editor-fixture";

export type EntryTitleRowProps = {
  /** The heading's text, such as the school. Blank shows "Untitled entry", styled as a placeholder. */
  heading: string;
  /** What the buttons call the entry, such as the collapsed row's name. Blank is "untitled entry". */
  name: string;
  onMove: (direction: MoveDirection) => void;
  /** Disables the up button, as on the first entry. */
  moveUpDisabled?: boolean;
  /** Disables the down button, as on the last entry. */
  moveDownDisabled?: boolean;
  onCollapse: () => void;
  onRemove: () => void;
};

const iconButton = "inline-flex size-6 items-center justify-center rounded-lg text-subtle hover:text-foreground";

/** An expanded entry's title row: drag handle, heading, then up, down, the collapse chevron and remove. */
export function EntryTitleRow({ heading, name, onMove, moveUpDisabled, moveDownDisabled, onCollapse, onRemove }: EntryTitleRowProps) {
  const text = heading.trim();
  const buttonName = name.trim() || "untitled entry";
  return (
    <div className="flex h-6 items-center gap-2">
      {/* Decorative until entries can be dragged: up and down move them for now. */}
      <GripVertical aria-hidden="true" className="size-4 shrink-0 text-subtle" />
      {/* Truncates; the title shows the full text on hover. A placeholder looks unlike typed text, as in the collapsed row. */}
      {text ? (
        <h3 title={text} className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
          {text}
        </h3>
      ) : (
        <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-muted italic">Untitled entry</h3>
      )}
      <div className="ml-1 flex shrink-0 items-center gap-0.5">
        <MoveButtons itemName={buttonName} onMove={onMove} moveUpDisabled={moveUpDisabled} moveDownDisabled={moveDownDisabled} />
        <button
          type="button"
          aria-label={`Collapse ${buttonName}`}
          aria-expanded="true"
          onClick={onCollapse}
          className={`ml-1 ${iconButton}`}
        >
          <ChevronUp aria-hidden="true" className="size-4" />
        </button>
        <button type="button" aria-label={`Remove ${buttonName}`} onClick={onRemove} className={iconButton}>
          <X aria-hidden="true" className="size-4" />
        </button>
      </div>
    </div>
  );
}
