"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { SortableListProps } from "@/lib/editor-fixture";

export type SortableRowProps = Pick<SortableListProps, "renderItem"> & { id: string; index: number };

/** A row of a SortableList: hands the card's row its node, its live drag transform and its handle's props. */
export function SortableRow({ id, index, renderItem }: SortableRowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition } = useSortable({ id });
  return renderItem(id, index, {
    setNode: setNodeRef,
    style: { transform: CSS.Transform.toString(transform), transition },
    handleProps: { ...attributes, ...listeners },
    setHandleNode: setActivatorNodeRef,
  });
}
