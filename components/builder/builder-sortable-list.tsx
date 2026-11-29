"use client";

import { useId, useMemo, useRef } from "react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Active,
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  type SortingStrategy,
} from "@dnd-kit/sortable";
import { SortableRow } from "@/components/builder/builder-sortable-row";
import type { SortableListProps } from "@/lib/editor-fixture";
import {
  cancelAnnouncement,
  dropAnnouncement,
  moveAnnouncement,
  pickupAnnouncement,
  SORTABLE_INSTRUCTIONS,
} from "@/lib/sortable-announcements";

// How far, in pixels, the mouse moves with its button down before the handle's row starts to drag.
const MOUSE_DRAG_DISTANCE = 4;

// No row moves out of the dragged row's way: a drop line shows where it will land instead.
const keepRowsInPlace: SortingStrategy = () => null;

/**
 * A list whose rows can be dragged into a new order by their handle, with the mouse, touch or the keyboard,
 * built on dnd-kit. It draws the rows in a <ul> of class `listClassName`
 * and reports a drop at a new place as a move from one index to another.
 * A live region announces the pickup, each move and the drop, naming rows by `itemName` ("Moved link 2 to position 1 of 3.").
 * With `dropIndicator`, the other rows stay in place during a drag and the row it is over is told which side
 * the dragged row will drop on, to draw a line there; without it, they move out of the dragged row's way.
 * With `wrap`, for rows that wrap across lines as chips do, they move out of its way sideways as well as up and down.
 * Its `children` follow the rows inside the <ul>, as the "+ Add" chip follows a category's skills.
 */
export function SortableList({
  ids: givenIds,
  listClassName,
  onMove,
  renderItem,
  itemName = "item",
  dropIndicator = false,
  wrap = false,
  children,
}: SortableListProps & { itemName?: string; dropIndicator?: boolean; wrap?: boolean }) {
  // The card hands a new array on every render; keyed on its contents, the ids, and the announcements built on them,
  // change only when the rows do, so dnd-kit doesn't resubscribe its live region on every keystroke.
  // JSON, so any id round-trips, even an empty one or one holding a separator character.
  const idsKey = JSON.stringify(givenIds);
  const ids = useMemo(() => JSON.parse(idsKey) as string[], [idsKey]);
  // A stable id, so the ids dnd-kit puts in aria-describedby match between prerender and hydration.
  const id = useId();
  // The row last announced as the one the dragged row is over. dnd-kit reports the dragged row over its own place
  // right after pickup; that is no move, and announcing it would cut off the pickup.
  const lastOver = useRef<UniqueIdentifier | null>(null);
  // Pickup, each move to a new place, the drop and a cancel, read out by the live region dnd-kit renders.
  const announcements = useMemo<Announcements>(() => {
    const index = (rowId: UniqueIdentifier | undefined) => {
      const found = rowId === undefined ? -1 : ids.indexOf(String(rowId));
      return found === -1 ? undefined : found;
    };
    // A dragged row that isn't one of the ids announces nothing, rather than a made-up position.
    const from = (active: Active) => index(active.id);
    return {
      onDragStart: ({ active }) => {
        lastOver.current = active.id;
        const start = from(active);
        return start === undefined ? undefined : pickupAnnouncement(itemName, start, ids.length);
      },
      onDragOver: ({ active, over }) => {
        const overId = over?.id ?? null;
        if (overId === lastOver.current) return undefined;
        lastOver.current = overId;
        const start = from(active);
        return start === undefined ? undefined : moveAnnouncement(itemName, start, index(over?.id), ids.length);
      },
      onDragEnd: ({ active, over }) => {
        const start = from(active);
        return start === undefined ? undefined : dropAnnouncement(itemName, start, index(over?.id), ids.length);
      },
      onDragCancel: ({ active }) => {
        const start = from(active);
        return start === undefined ? undefined : cancelAnnouncement(itemName, start, ids.length);
      },
    };
  }, [ids, itemName]);
  // The mouse or a finger drags a handle; the keyboard picks it up with Space or Enter and moves it with the arrow keys.
  // Mouse and touch sensors rather than one pointer sensor, so a touch doesn't start two drags. A touch drag starts at
  // once: the handle is touch-none, so a finger on it never scrolls the page and needs no delay to tell the two apart.
  // A mouse drag starts once the pointer has moved a few pixels, so a plain click on the handle isn't announced as one.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: MOUSE_DRAG_DISTANCE } }),
    useSensor(TouchSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from !== -1 && to !== -1) onMove(from, to);
  };
  return (
    <DndContext
      id={id}
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
      accessibility={{ announcements, screenReaderInstructions: { draggable: SORTABLE_INSTRUCTIONS } }}
    >
      <SortableContext items={ids} strategy={dropIndicator ? keepRowsInPlace : wrap ? rectSortingStrategy : verticalListSortingStrategy}>
        {/* Inside the context, so the live region and instructions dnd-kit adds are the list's siblings, not its items. */}
        <ul className={listClassName}>
          {ids.map((rowId, index) => (
            <SortableRow key={rowId} id={rowId} index={index} renderItem={renderItem} dropIndicator={dropIndicator} />
          ))}
          {children}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
