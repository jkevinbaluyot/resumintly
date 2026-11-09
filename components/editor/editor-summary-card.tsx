import { AlignLeft } from "lucide-react";
import { SectionCard } from "@/components/editor/editor-section-card";
import type { SummaryEditorProps } from "@/lib/editor-fixture";

/** The Summary card of the editor: the short paragraph under the resume's header. */
export function SummaryEditorCard({ summary, onToggleVisible, onMoveSection }: SummaryEditorProps) {
  return (
    <SectionCard
      title="Summary"
      icons={<AlignLeft aria-hidden="true" className="size-4.5 text-accent" />}
      visible={summary.visible}
      onToggleVisible={onToggleVisible}
      onMoveSection={onMoveSection}
    >
      {null}
    </SectionCard>
  );
}
