"use client";

import { useId } from "react";
import { closestCenter, DndContext, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { SortableRow } from "@/components/builder/builder-sortable-row";
import type { SortableListProps } from "@/lib/editor-fixture";

/**
 * A list whose rows can be dragged into a new order by their handle, with the mouse, touch or the keyboard,
 * built on dnd-kit. It renders
 * inside the card's <ul> and reports a drop at a new place as a move from one index to another.
 */
export function SortableList({ ids, onMove, renderItem }: SortableListProps) {
  // A stable id, so the ids dnd-kit puts in aria-describedby match between prerender and hydration.
  const id = useId();
  // The mouse or a finger drags a handle; the keyboard picks it up with Space or Enter and moves it with the arrow keys.
  // Mouse and touch sensors rather than one pointer sensor, so a touch doesn't start two drags. A touch drag starts at
  // once: the handle is touch-none, so a finger on it never scrolls the page and needs no delay to tell the two apart.
  const sensors = useSensors(
    useSensor(MouseSensor),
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
    <DndContext id={id} sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={[...ids]} strategy={verticalListSortingStrategy}>
        {ids.map((rowId, index) => (
          <SortableRow key={rowId} id={rowId} index={index} renderItem={renderItem} />
        ))}
      </SortableContext>
    </DndContext>
  );
}
