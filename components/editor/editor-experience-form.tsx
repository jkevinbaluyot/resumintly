import { GripVertical } from "lucide-react";
import { TextField } from "@/components/editor/editor-text-field";
import type { ExperienceEntryProps } from "@/lib/editor-fixture";

/** An expanded experience entry, in its entry list's row: its title row, its fields and its bullets. */
export function ExperienceEntryForm({ item, onFieldChange }: ExperienceEntryProps) {
  const name = item.company.trim() || item.title.trim();
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-accent/60 bg-surface p-4">
      <div className="flex h-6 items-center gap-2">
        {/* Decorative until entries can be dragged: up and down move them for now. */}
        <GripVertical aria-hidden="true" className="size-4 shrink-0 text-subtle" />
        <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{name || "Untitled entry"}</h3>
      </div>
      <TextField label="Company" value={item.company} onChange={(value) => onFieldChange("company", value)} />
      <TextField label="Job title" value={item.title} onChange={(value) => onFieldChange("title", value)} />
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
