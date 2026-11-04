import { useId } from "react";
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
  const inputId = useId();
  const hintId = useId();
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2 text-xs leading-4">
        <label htmlFor={inputId} className="font-medium text-muted">
          {label}
        </label>
        {hint && (
          <span id={hintId} className="text-subtle">
            {hint}
          </span>
        )}
      </div>
      <EditorInput
        id={inputId}
        type={type}
        value={value}
        aria-describedby={hint ? hintId : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
