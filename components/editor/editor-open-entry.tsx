"use client";

import { useCallback, type ReactNode } from "react";
import { EntryTitleRowSortable } from "@/components/editor/editor-entry-title-row";
import type { SortableRowBinding } from "@/lib/editor-fixture";

export type OpenEntryProps = {
  /** Called with the row's node, so the list can focus into its form. */
  onNode: (node: HTMLLIElement | null) => void;
  /** Set by a sortable list: the row's node and drag transform, and the handle its title row's grip takes. */
  sortable?: SortableRowBinding;
  /** The entry's form. */
  children: ReactNode;
};

/** An entry list's expanded row, in a <ul>: its form, its title row's grip the drag button in a sortable list. */
export function OpenEntry({ onNode, sortable, children }: OpenEntryProps) {
  const { setNode, style } = sortable ?? {};
  // Stable while setNode is, so a re-render (a keystroke in the form) doesn't detach and re-attach the row in the sortable list.
  const ref = useCallback(
    (node: HTMLLIElement | null) => {
      onNode(node);
      setNode?.(node);
    },
    [onNode, setNode],
  );
  return (
    <li ref={ref} style={style}>
      <EntryTitleRowSortable value={sortable}>{children}</EntryTitleRowSortable>
    </li>
  );
}
