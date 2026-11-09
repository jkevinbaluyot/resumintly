import { useId } from "react";

export type TextAreaFieldProps = {
  label: string;
  value: string;
  /** A short note shown at the right, in line with the label. */
  hint?: string;
  onChange: (value: string) => void;
};

/**
 * An editor textarea with its visible label above it, styled as one row like an editor input.
 * Text past its width is clipped: a textarea can't end it with an ellipsis.
 */
export function TextAreaField({ label, value, hint, onChange }: TextAreaFieldProps) {
  const fieldId = useId();
  const hintId = useId();
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2 text-xs leading-4">
        <label htmlFor={fieldId} className="font-medium text-muted">
          {label}
        </label>
        {hint && (
          <span id={hintId} className="text-muted">
            {hint}
          </span>
        )}
      </div>
      <textarea
        id={fieldId}
        rows={1}
        value={value}
        aria-describedby={hint ? hintId : undefined}
        onChange={(event) => onChange(event.target.value)}
        className="block h-9 w-full min-w-0 resize-none overflow-hidden rounded-xl border border-subtle/40 bg-background px-3 py-1.75 text-sm leading-5 text-ellipsis whitespace-nowrap text-foreground focus-visible:border-accent focus-visible:outline-1 focus-visible:outline-accent"
      />
    </div>
  );
}
