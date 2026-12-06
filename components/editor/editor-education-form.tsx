import { DatesField } from "@/components/editor/editor-dates-field";
import { EntryTitleRow } from "@/components/editor/editor-entry-title-row";
import { RemoveEntryButton } from "@/components/editor/editor-remove-entry-button";
import { TextField } from "@/components/editor/editor-text-field";
import { educationName, type EducationEntryProps } from "@/lib/editor-fixture";

/** An expanded education entry, in its entry list's row: its title row and its fields. */
export function EducationEntryForm({ item, onFieldChange, onCollapse, onRemove, onMove, moveUpDisabled, moveDownDisabled }: EducationEntryProps) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-accent/60 bg-surface p-4">
      <EntryTitleRow
        heading={item.school}
        name={educationName(item)}
        onMove={onMove}
        moveUpDisabled={moveUpDisabled}
        moveDownDisabled={moveDownDisabled}
        onCollapse={onCollapse}
      />
      <TextField label="School" value={item.school} onChange={(value) => onFieldChange("school", value)} />
      <TextField label="Degree" value={item.degree} onChange={(value) => onFieldChange("degree", value)} />
      <TextField label="Location" value={item.location} onChange={(value) => onFieldChange("location", value)} />
      <DatesField value={item.dates} onChange={(value) => onFieldChange("dates", value)} />
      <RemoveEntryButton name={educationName(item)} onRemove={onRemove} />
    </div>
  );
}
