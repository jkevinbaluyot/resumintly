import { ChevronDown, ChevronUp } from "lucide-react";
import type { MoveDirection } from "@/lib/editor-fixture";

export type MoveButtonsProps = {
  /** What the buttons call the thing they move, such as "Summary" in "Move Summary up". */
  itemName: string;
  onMove: (direction: MoveDirection) => void;
  /** Disables the up button, as on the first item. */
  moveUpDisabled?: boolean;
  /** Disables the down button, as on the last item. */
  moveDownDisabled?: boolean;
};

const moveButton =
  "inline-flex size-6 items-center justify-center rounded-lg border border-subtle/40 text-muted hover:border-subtle hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-subtle/40 disabled:hover:text-muted";

/** The up and down buttons of a list row or section title row. Their container sets the spacing. */
export function MoveButtons({ itemName, onMove, moveUpDisabled, moveDownDisabled }: MoveButtonsProps) {
  return (
    <>
      <button
        type="button"
        aria-label={`Move ${itemName} up`}
        disabled={moveUpDisabled}
        onClick={() => onMove("up")}
        className={moveButton}
      >
        <ChevronUp aria-hidden="true" className="size-3.5" />
      </button>
      <button
        type="button"
        aria-label={`Move ${itemName} down`}
        disabled={moveDownDisabled}
        onClick={() => onMove("down")}
        className={moveButton}
      >
        <ChevronDown aria-hidden="true" className="size-3.5" />
      </button>
    </>
  );
}
