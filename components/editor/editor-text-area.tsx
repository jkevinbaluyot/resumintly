import { EditorField } from "@/components/editor/editor-field";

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
  return (
    <EditorField label={label} hint={hint}>
      {(control) => (
        <textarea
          {...control}
          rows={1}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="block h-9 w-full min-w-0 resize-none overflow-hidden rounded-xl border border-subtle/40 bg-background px-3 py-1.75 text-sm leading-5 text-ellipsis whitespace-nowrap text-foreground focus-visible:border-accent focus-visible:outline-1 focus-visible:outline-accent"
        />
      )}
    </EditorField>
  );
}
