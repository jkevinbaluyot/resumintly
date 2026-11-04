import { useId } from "react";

export type TextFieldProps = {
  label: string;
  value: string;
  type?: "text" | "email" | "tel";
};

/** Text input styles shared by every editor input, labelled by a field or named by its list row. */
export const editorInput =
  "h-9 w-full min-w-0 rounded-xl border border-border bg-background px-3 text-sm text-ellipsis text-foreground focus-visible:border-accent focus-visible:outline-1 focus-visible:outline-accent";

/** An editor input with its visible label above it. */
export function TextField({ label, value, type = "text" }: TextFieldProps) {
  const inputId = useId();
  return (
    <div>
      <label htmlFor={inputId} className="mb-1 block text-xs leading-4 font-medium text-muted">
        {label}
      </label>
      <input id={inputId} type={type} value={value} readOnly className={editorInput} />
    </div>
  );
}
