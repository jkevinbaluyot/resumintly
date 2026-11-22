import { TextField } from "@/components/editor/editor-text-field";

export type DatesFieldProps = {
  value: string;
  onChange: (value: string) => void;
};

/** An entry's free-text Dates field, with the format hint beside its label. */
export function DatesField({ value, onChange }: DatesFieldProps) {
  return <TextField label="Dates" hint="e.g. Mon YYYY – Mon YYYY" value={value} onChange={onChange} />;
}
