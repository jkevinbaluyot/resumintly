import { Briefcase } from "lucide-react";
import { EntryList, type EntrySectionEditorProps } from "@/components/editor/editor-entry-list";
import { SectionCard } from "@/components/editor/editor-section-card";
import { entryCount } from "@/lib/editor-fixture";

/** The Experience card of the editor: a row per job, collapsed unless expanded, then "Add experience". */
export function ExperienceEditorCard({
  visible,
  rows,
  expandedId,
  expandedSlot,
  sortable,
  onToggleVisible,
  onMoveSection,
  onExpand,
  onMove,
  onAdd,
}: EntrySectionEditorProps) {
  return (
    <SectionCard
      title="Experience"
      icon={<Briefcase aria-hidden="true" className="size-4.5 text-accent" />}
      count={entryCount(rows.length)}
      visible={visible}
      onToggleVisible={onToggleVisible}
      onMoveSection={onMoveSection}
    >
      <EntryList
        rows={rows}
        addLabel="Add experience"
        expandedId={expandedId}
        expandedSlot={expandedSlot}
        sortable={sortable}
        onExpand={onExpand}
        onMove={onMove}
        onAdd={onAdd}
      />
    </SectionCard>
  );
}
