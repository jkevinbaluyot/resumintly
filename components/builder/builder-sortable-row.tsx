"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { SortableListProps } from "@/lib/editor-fixture";

export type SortableRowProps = Pick<SortableListProps, "renderItem"> & { id: string; index: number };

/** A row of a SortableList: hands the card's row its node, its live drag transform and its handle's props. */
export function SortableRow({ id, index, renderItem }: SortableRowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  return renderItem(id, index, {
    setNode: setNodeRef,
    // The dragged row is drawn above the others, so it doesn't pass under the rows after it.
    style: { transform: CSS.Transform.toString(transform), transition, ...(isDragging && { position: "relative", zIndex: 1 }) },
    handleProps: { ...attributes, ...listeners },
    setHandleNode: setActivatorNodeRef,
  });
}
