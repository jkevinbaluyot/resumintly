import type { ReactNode } from "react";
import { Users } from "lucide-react";
import { EntryList } from "@/components/editor/editor-entry-list";
import { ReferencesModeControl } from "@/components/editor/editor-references-mode";
import { SectionCard } from "@/components/editor/editor-section-card";
import {
  entryCount,
  type ReferencesEditorEvents,
  type ReferencesSectionData,
  type SectionTitleRowEvents,
  type SortableItems,
} from "@/lib/editor-fixture";

/** The data the References card shows, and what it reports. It is fixed at the bottom, so it can be hidden but not moved. */
export type ReferencesEditorProps = Pick<SectionTitleRowEvents, "onToggleVisible"> &
  ReferencesEditorEvents &
  ReferencesSectionData & {
    /** The expanded row's form, shown in place of the row whose id is `expandedId`. */
    expandedSlot?: ReactNode;
    /** Makes the references draggable. Without it they render as a plain list. */
    sortableEntries?: SortableItems;
  };

/**
 * The References card of the editor: the mode control, then, when the entries are shown, a row
 * per reference, collapsed unless expanded, and "Add reference".
 */
export function ReferencesEditorCard({
  visible,
  mode,
  rows,
  expandedId,
  expandedSlot,
  onToggleVisible,
  onModeChange,
  onExpand,
  onMove,
  onAdd,
  sortableEntries,
}: ReferencesEditorProps) {
  return (
    <SectionCard
      title="References"
      icon={<Users aria-hidden="true" className="size-4.5 text-accent" />}
      count={entryCount(rows.length)}
      fixed="bottom"
      visible={visible}
      onToggleVisible={onToggleVisible}
    >
      <ReferencesModeControl mode={mode} onModeChange={onModeChange} />
      {mode === "full" && (
        <EntryList
          rows={rows}
          addLabel="Add reference"
          expandedId={expandedId}
          expandedSlot={expandedSlot}
          onExpand={onExpand}
          onMove={onMove}
          onAdd={onAdd}
          sortable={sortableEntries}
        />
      )}
    </SectionCard>
  );
}
