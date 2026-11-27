import type { ComponentProps } from "react";
import { EditorField } from "@/components/editor/editor-field";
import { EditorInput } from "@/components/editor/editor-input";

export type TextFieldProps = {
  label: string;
  value: string;
  type?: "text" | "email" | "tel";
  /** The input's `autocomplete`. Leave it out to let the browser decide; "off" for someone else's details. */
  autoComplete?: ComponentProps<"input">["autoComplete"];
  /** A short note shown at the right, in line with the label. */
  hint?: string;
  onChange: (value: string) => void;
};

/** An editor input with its visible label above it. */
export function TextField({ label, value, type = "text", autoComplete, hint, onChange }: TextFieldProps) {
  return (
    <EditorField label={label} hint={hint}>
      {(control) => (
        <EditorInput
          {...control}
          type={type}
          autoComplete={autoComplete}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </EditorField>
  );
}
