"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { SortableListProps } from "@/lib/editor-fixture";

export type SortableRowProps = Pick<SortableListProps, "renderItem"> & {
  id: string;
  index: number;
  /** Marks the row the drag is over with the side the dragged row will drop on. */
  dropIndicator?: boolean;
};

/** A row of a SortableList: hands the card's row its node, its live drag transform and its handle's props. */
export function SortableRow({ id, index, renderItem, dropIndicator = false }: SortableRowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging, isOver, activeIndex } =
    useSortable({ id });
  // Dragged down onto this row, the dragged row drops after it; dragged up, before it. Over its own place, nowhere.
  const side = dropIndicator && isOver && !isDragging ? (activeIndex < index ? "after" : "before") : undefined;
  return renderItem(id, index, {
    setNode: setNodeRef,
    // The dragged row is drawn above the others, so it doesn't pass under the rows after it.
    // With the drop line, no row moves aside, so the dragged row gets a background to hide the row under it.
    style: {
      transform: CSS.Transform.toString(transform),
      transition,
      ...(isDragging && { position: "relative", zIndex: 1 }),
      ...(isDragging && dropIndicator && { background: "var(--color-surface)" }),
    },
    handleProps: { ...attributes, ...listeners },
    setHandleNode: setActivatorNodeRef,
    ...(side && { dropIndicator: side }),
  });
}
