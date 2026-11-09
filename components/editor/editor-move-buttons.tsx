import { ChevronDown, ChevronUp } from "lucide-react";
import type { MoveDirection } from "@/lib/editor-fixture";

export type MoveButtonsProps = {
  /** What the buttons call the thing they move, such as "Summary" in "Move Summary up". */
  itemName: string;
  onMove: (direction: MoveDirection) => void;
};

const moveButton =
  "inline-flex size-6 items-center justify-center rounded-lg border border-subtle/40 text-muted hover:border-subtle hover:text-foreground";

/** The up and down buttons of a list row or section title row. Their container sets the spacing. */
export function MoveButtons({ itemName, onMove }: MoveButtonsProps) {
  return (
    <>
      <button type="button" aria-label={`Move ${itemName} up`} onClick={() => onMove("up")} className={moveButton}>
        <ChevronUp aria-hidden="true" className="size-3.5" />
      </button>
      <button type="button" aria-label={`Move ${itemName} down`} onClick={() => onMove("down")} className={moveButton}>
        <ChevronDown aria-hidden="true" className="size-3.5" />
      </button>
    </>
  );
}
