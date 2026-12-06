import { EntryTitleRow } from "@/components/editor/editor-entry-title-row";
import { RemoveEntryButton } from "@/components/editor/editor-remove-entry-button";
import { TextField } from "@/components/editor/editor-text-field";
import { referenceName, type ReferenceEntryProps } from "@/lib/editor-fixture";

/** An expanded reference, in the References card's entry list: its title row and its fields. */
export function ReferenceEntryForm({ item, onFieldChange, onCollapse, onRemove, onMove, moveUpDisabled, moveDownDisabled }: ReferenceEntryProps) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-accent/60 bg-surface p-4">
      <EntryTitleRow
        heading={item.name}
        name={referenceName(item)}
        onMove={onMove}
        moveUpDisabled={moveUpDisabled}
        moveDownDisabled={moveDownDisabled}
        onCollapse={onCollapse}
      />
      {/* Autofill would offer the user's own name, email and phone: these are someone else's. */}
      <TextField label="Name" autoComplete="off" value={item.name} onChange={(value) => onFieldChange("name", value)} />
      <TextField label="Title" autoComplete="off" value={item.title} onChange={(value) => onFieldChange("title", value)} />
      <TextField label="Company" autoComplete="off" value={item.company} onChange={(value) => onFieldChange("company", value)} />
      <TextField label="Email" autoComplete="off" type="email" value={item.email} onChange={(value) => onFieldChange("email", value)} />
      <TextField label="Phone" autoComplete="off" type="tel" value={item.phone} onChange={(value) => onFieldChange("phone", value)} />
      <RemoveEntryButton name={referenceName(item)} onRemove={onRemove} />
    </div>
  );
}
