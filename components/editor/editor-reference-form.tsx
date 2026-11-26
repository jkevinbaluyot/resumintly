import { EntryTitleRow } from "@/components/editor/editor-entry-title-row";
import { TextField } from "@/components/editor/editor-text-field";
import { referenceName, type ReferenceEntryProps } from "@/lib/editor-fixture";

/** An expanded reference, in the References card's entry list: its title row and its fields. */
export function ReferenceEntryForm({ item, onFieldChange, onCollapse, onRemove, onMove }: ReferenceEntryProps) {
  return (
    <div>
      <EntryTitleRow
        heading={item.name}
        name={referenceName(item)}
        onMove={onMove}
        onCollapse={onCollapse}
        onRemove={onRemove}
      />
      <TextField label="Name" value={item.name} onChange={(value) => onFieldChange("name", value)} />
      <TextField label="Title" value={item.title} onChange={(value) => onFieldChange("title", value)} />
      <TextField label="Company" value={item.company} onChange={(value) => onFieldChange("company", value)} />
      <TextField label="Email" value={item.email} onChange={(value) => onFieldChange("email", value)} />
      <TextField label="Phone" value={item.phone} onChange={(value) => onFieldChange("phone", value)} />
    </div>
  );
}
