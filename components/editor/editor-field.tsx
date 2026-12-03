import { useId, type ReactNode } from "react";

/** The props an editor field passes to its control, to tie it to the label and hint. */
export type EditorFieldControlProps = {
  id: string;
  "aria-describedby": string | undefined;
};

export type EditorFieldProps = {
  label: string;
  /** A short note shown at the right, in line with the label. */
  hint?: string;
  /** Renders the control, given the props that tie it to the label and hint. */
  children: (control: EditorFieldControlProps) => ReactNode;
};

/** The typography of a field label, shared by the headings of field groups (Links, Bullets). */
export const fieldLabelClass = "text-xs leading-4 font-medium text-muted";

/** An editor control with its visible label above it, and an optional hint beside the label. */
export function EditorField({ label, hint, children }: EditorFieldProps) {
  const controlId = useId();
  const hintId = useId();
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2 text-xs leading-4">
        <label htmlFor={controlId} className={fieldLabelClass}>
          {label}
        </label>
        {hint && (
          <span id={hintId} className="text-muted">
            {hint}
          </span>
        )}
      </div>
      {children({ id: controlId, "aria-describedby": hint ? hintId : undefined })}
    </div>
  );
}
