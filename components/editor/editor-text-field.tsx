import { EditorField } from "@/components/editor/editor-field";
import { EditorInput } from "@/components/editor/editor-input";

export type TextFieldProps = {
  label: string;
  value: string;
  type?: "text" | "email" | "tel";
  /** A short note shown at the right, in line with the label. */
  hint?: string;
  onChange: (value: string) => void;
};

/** An editor input with its visible label above it. */
export function TextField({ label, value, type = "text", hint, onChange }: TextFieldProps) {
  return (
    <EditorField label={label} hint={hint}>
      {(control) => (
        <EditorInput {...control} type={type} value={value} onChange={(event) => onChange(event.target.value)} />
      )}
    </EditorField>
  );
}
