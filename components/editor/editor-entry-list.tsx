"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { AddButton } from "@/components/editor/editor-add-button";
import { EntryListRow } from "@/components/editor/editor-entry-row";
import { EntryTitleRowSortable } from "@/components/editor/editor-entry-title-row";
import type {
  EntryListEvents,
  EntryRow,
  EntrySectionData,
  SectionTitleRowEvents,
  SortableItems,
  SortableRowBinding,
} from "@/lib/editor-fixture";

export type EntryListProps = EntryListEvents & {
  rows: EntryRow[];
  /** The add button's text, such as "Add education". */
  addLabel: string;
  /** The row shown expanded, as `expandedSlot`, instead of collapsed. Without a slot it stays collapsed. */
  expandedId?: string;
  /** The expanded row's form. */
  expandedSlot?: ReactNode;
  /** Makes the rows draggable, the expanded one by its title row's grip. Without it they render as a plain list. */
  sortable?: SortableItems;
};

/** The data an Education or Experience card shows, and what it reports. */
export type EntrySectionEditorProps = SectionTitleRowEvents &
  EntryListEvents &
  EntrySectionData & {
    /** The expanded row's form, shown in place of the row whose id is `expandedId`. */
    expandedSlot?: ReactNode;
    /** Makes the entries draggable. Without it they render as a plain list. */
    sortable?: SortableItems;
  };

/** A text field that can take focus: not hidden, not disabled. */
const focusableField = 'input:not([type="hidden"]):not(:disabled), textarea:not(:disabled)';
/** Any control that can take focus, for a form with no text field. */
const focusableControl = `${focusableField}, select:not(:disabled), button:not(:disabled), [href], [tabindex]:not([tabindex="-1"])`;
// The rows' <ul>, drawn by the list or, when the rows are sortable, by the sortable list.
const rowsListClass = "flex flex-col gap-2";

/**
 * The rows of an entry section, collapsed except the expanded one, then its add button.
 *
 * Expanding or collapsing swaps a row for its form or back, so the control that had focus is gone.
 * When the expanded row changes after the first render, focus moves before the change is painted:
 * into the opened form's first text field (or its first control), or, when a row collapses with
 * none opened in its place, to that row's expand chevron. When the open row is removed, so it has no
 * chevron to return to, focus moves to the add button.
 */
export function EntryList({ rows, addLabel, expandedId, expandedSlot, sortable, onExpand, onMove, onAdd }: EntryListProps) {
  // The row actually drawn expanded: an id with no row, or with no slot, leaves every row collapsed.
  const openId = expandedSlot != null && rows.some((row) => row.id === expandedId) ? expandedId : undefined;
  const previousOpenIdRef = useRef(openId);
  const openEntryRef = useRef<HTMLLIElement>(null);
  const chevronsRef = useRef(new Map<string, HTMLButtonElement>());
  const addButtonRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const previousOpenId = previousOpenIdRef.current;
    previousOpenIdRef.current = openId;
    if (openId === previousOpenId) return;
    if (openId !== undefined) {
      const entry = openEntryRef.current;
      (entry?.querySelector<HTMLElement>(focusableField) ?? entry?.querySelector<HTMLElement>(focusableControl))?.focus();
    } else if (previousOpenId !== undefined) {
      // Absent when the collapsed entry was removed: there is no row to return to.
      (chevronsRef.current.get(previousOpenId) ?? addButtonRef.current)?.focus();
    }
  }, [openId]);

  // A row, collapsed or expanded; a sortable list passes the binding that lets it drag.
  const renderRow = (id: string, index: number, binding?: SortableRowBinding) => {
    const row = rows.find((candidate) => candidate.id === id);
    if (!row) return null;
    if (row.id === openId) {
      const { setNode, style } = binding ?? {};
      return (
        <li
          key={row.id}
          ref={(node) => {
            openEntryRef.current = node;
            setNode?.(node);
          }}
          style={style}
        >
          <EntryTitleRowSortable value={binding}>{expandedSlot}</EntryTitleRowSortable>
        </li>
      );
    }
    return (
      <EntryListRow
        key={row.id}
        row={row}
        chevronRef={(chevron) => {
          if (!chevron) return;
          chevronsRef.current.set(row.id, chevron);
          return () => {
            chevronsRef.current.delete(row.id);
          };
        }}
        onExpand={() => onExpand(row.id)}
        onMove={(direction) => onMove(row.id, direction)}
        // Disabled at the ends only in a sortable list, as the links are, so a plain list keeps its markup.
        moveUpDisabled={sortable !== undefined && index === 0}
        moveDownDisabled={sortable !== undefined && index === rows.length - 1}
        sortable={binding}
      />
    );
  };

  return (
    <div className="flex flex-col gap-2">
      {rows.length > 0 &&
        (sortable ? (
          <sortable.List
            ids={rows.map((row) => row.id)}
            listClassName={rowsListClass}
            onMove={sortable.onMove}
            renderItem={renderRow}
          />
        ) : (
          <ul className={rowsListClass}>{rows.map((row, index) => renderRow(row.id, index))}</ul>
        ))}
      <AddButton ref={addButtonRef} label={addLabel} onClick={onAdd} />
    </div>
  );
}
