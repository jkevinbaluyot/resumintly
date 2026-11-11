import type { ReactNode } from "react";
import { AddButton } from "@/components/editor/editor-add-button";
import { EntryListRow } from "@/components/editor/editor-entry-row";
import type { EntryListEvents, EntryRow, EntrySectionData, SectionTitleRowEvents } from "@/lib/editor-fixture";

export type EntryListProps = EntryListEvents & {
  rows: EntryRow[];
  /** The add button's text, such as "Add education". */
  addLabel: string;
  /** The row shown expanded, as `expandedSlot`, instead of collapsed. Without a slot it stays collapsed. */
  expandedId?: string;
  /** The expanded row's form. */
  expandedSlot?: ReactNode;
};

/** The data an Education or Experience card shows, and what it reports. */
export type EntrySectionEditorProps = SectionTitleRowEvents &
  EntryListEvents &
  EntrySectionData & {
    /** The expanded row's form, shown in place of the row whose id is `expandedId`. */
    expandedSlot?: ReactNode;
  };

/** The rows of an entry section, collapsed except the expanded one, then its add button. */
export function EntryList({ rows, addLabel, expandedId, expandedSlot, onExpand, onMove, onAdd }: EntryListProps) {
  return (
    <div className="flex flex-col gap-2">
      {rows.length > 0 && (
        <ul className="flex flex-col gap-2">
          {rows.map((row) =>
            row.id === expandedId && expandedSlot != null ? (
              <li key={row.id}>{expandedSlot}</li>
            ) : (
              <EntryListRow
                key={row.id}
                row={row}
                onExpand={() => onExpand(row.id)}
                onMove={(direction) => onMove(row.id, direction)}
              />
            ),
          )}
        </ul>
      )}
      <AddButton label={addLabel} onClick={onAdd} />
    </div>
  );
}
