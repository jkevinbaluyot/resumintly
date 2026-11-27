"use client";

import { useLayoutEffect, useRef, type MouseEvent } from "react";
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

/**
 * The up and down buttons of a list row or section title row. Their container sets the spacing.
 * A focused button that its move disables, as up on reaching the top, hands focus to the other one,
 * so focus doesn't drop to the page.
 */
export function MoveButtons({ itemName, onMove, moveUpDisabled, moveDownDisabled }: MoveButtonsProps) {
  const upRef = useRef<HTMLButtonElement>(null);
  const downRef = useRef<HTMLButtonElement>(null);
  // The focused button just clicked, until the next render.
  const movedFrom = useRef<HTMLButtonElement | null>(null);

  // After every render, so a click is forgotten on the next one whether or not its move disabled the button.
  useLayoutEffect(() => {
    const clicked = movedFrom.current;
    movedFrom.current = null;
    if (!clicked?.disabled) return;
    (clicked === upRef.current ? downRef.current : upRef.current)?.focus();
  });

  const move = (event: MouseEvent<HTMLButtonElement>, direction: MoveDirection) => {
    movedFrom.current = document.activeElement === event.currentTarget ? event.currentTarget : null;
    onMove(direction);
  };
  return (
    <>
      <button
        ref={upRef}
        type="button"
        aria-label={`Move ${itemName} up`}
        disabled={moveUpDisabled}
        onClick={(event) => move(event, "up")}
        className={moveButton}
      >
        <ChevronUp aria-hidden="true" className="size-3.5" />
      </button>
      <button
        ref={downRef}
        type="button"
        aria-label={`Move ${itemName} down`}
        disabled={moveDownDisabled}
        onClick={(event) => move(event, "down")}
        className={moveButton}
      >
        <ChevronDown aria-hidden="true" className="size-3.5" />
      </button>
    </>
  );
}
