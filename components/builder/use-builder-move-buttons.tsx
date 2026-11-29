"use client";

import { useState } from "react";
import type { MoveDirection } from "@/lib/editor-fixture";
import { moveAnnouncement } from "@/lib/sortable-announcements";

/**
 * Moves a row of a sortable list one place up or down, by its id, as its up and down buttons ask,
 * through `move(from, to)`. A row at that end, or an id not in `ids`, doesn't move. Also returns
 * what a live region should say about the last move ("Moved link 1 to position 2 of 3."), naming
 * rows by `itemName`, as dnd-kit reads out a drag.
 */
export function useBuilderMoveButtons(itemName: string, ids: readonly string[], move: (from: number, to: number) => void) {
  const [moveStatus, setMoveStatus] = useState("");
  const onMove = (id: string, direction: MoveDirection) => {
    const from = ids.indexOf(id);
    const to = direction === "up" ? from - 1 : from + 1;
    if (from === -1 || to < 0 || to >= ids.length) return;
    move(from, to);
    const next = moveAnnouncement(itemName, from, to, ids.length);
    // The same move twice would leave the live region's text unchanged and unread: a trailing no-break space changes it.
    setMoveStatus((previous) => (previous === next ? `${next}\u00A0` : next));
  };
  return { moveStatus, onMove };
}
