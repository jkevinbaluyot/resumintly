import { AlignLeft } from "lucide-react";
import { SectionCard } from "@/components/editor/editor-section-card";
import { TextAreaField } from "@/components/editor/editor-text-area";
import type { SummaryEditorProps } from "@/lib/editor-fixture";

/** The Summary card of the editor: the short paragraph under the resume's header. */
export function SummaryEditorCard({ summary, onToggleVisible, onMoveSection, onSummaryChange }: SummaryEditorProps) {
  return (
    <SectionCard
      title="Summary"
      icon={<AlignLeft aria-hidden="true" className="size-4.5 text-accent" />}
      visible={summary.visible}
      onToggleVisible={onToggleVisible}
      onMoveSection={onMoveSection}
    >
      <TextAreaField
        label="Summary"
        hint="Supports **bold**, *italic*, [link](url)"
        value={summary.text}
        onChange={onSummaryChange}
      />
    </SectionCard>
  );
}
