import { ChevronUp, GripVertical, X } from "lucide-react";
import { MoveButtons } from "@/components/editor/editor-move-buttons";
import { TextField } from "@/components/editor/editor-text-field";
import type { EducationEntryProps } from "@/lib/editor-fixture";

/** An expanded education entry, in its entry list's row: its title row and its fields. */
export function EducationEntryForm({ item, onFieldChange, onCollapse, onRemove, onMove }: EducationEntryProps) {
  const title = item.school.trim();
  const name = title || "untitled entry";
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-accent/60 bg-surface p-4">
      <div className="flex h-6 items-center gap-2">
        {/* Decorative until entries can be dragged: up and down move them for now. */}
        <GripVertical aria-hidden="true" className="size-4 shrink-0 text-subtle" />
        <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{title || "Untitled entry"}</h3>
        <div className="ml-1 flex shrink-0 items-center gap-0.5">
          <MoveButtons itemName={name} onMove={onMove} />
          <button
            type="button"
            aria-label={`Collapse ${name}`}
            aria-expanded="true"
            onClick={onCollapse}
            className="ml-1 inline-flex size-6 items-center justify-center rounded-lg text-subtle hover:text-foreground"
          >
            <ChevronUp aria-hidden="true" className="size-4" />
          </button>
          <button
            type="button"
            aria-label={`Remove ${name}`}
            onClick={onRemove}
            className="inline-flex size-6 items-center justify-center rounded-lg text-subtle hover:text-foreground"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      </div>
      <TextField label="School" value={item.school} onChange={(value) => onFieldChange("school", value)} />
      <TextField label="Degree" value={item.degree} onChange={(value) => onFieldChange("degree", value)} />
      <TextField label="Location" value={item.location} onChange={(value) => onFieldChange("location", value)} />
      <TextField
        label="Dates"
        hint="e.g. Mon YYYY – Mon YYYY"
        value={item.dates}
        onChange={(value) => onFieldChange("dates", value)}
      />
    </div>
  );
}
