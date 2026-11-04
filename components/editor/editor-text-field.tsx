import { useId } from "react";

export type TextFieldProps = {
  label: string;
  value: string;
  type?: "text" | "email" | "tel";
  /** A short note shown at the right, in line with the label. */
  hint?: string;
  onChange: (value: string) => void;
};

/** Text input styles shared by every editor input, labelled by a field or named by its list row. */
export const editorInput =
  "h-9 w-full min-w-0 rounded-xl border border-subtle/40 bg-background px-3 text-sm text-ellipsis text-foreground focus-visible:border-accent focus-visible:outline-1 focus-visible:outline-accent";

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
      <input
        id={inputId}
        type={type}
        value={value}
        aria-describedby={hint ? hintId : undefined}
        onChange={(event) => onChange(event.target.value)}
        className={editorInput}
      />
    </div>
  );
}
