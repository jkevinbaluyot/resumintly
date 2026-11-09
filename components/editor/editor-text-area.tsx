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
 * At rest, text past its width is clipped: a textarea can't end it with an ellipsis. While it has
 * focus it grows with its text, wrapped and with its line breaks, up to a few lines, then scrolls;
 * on blur it goes back to one row.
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
          className="block h-9 w-full min-w-0 resize-none overflow-hidden rounded-xl border border-subtle/40 bg-background px-3 py-1.75 text-sm leading-5 text-ellipsis whitespace-nowrap text-foreground focus:h-auto focus:min-h-9 focus:max-h-48 focus:field-sizing-content focus:overflow-y-auto focus:whitespace-pre-wrap focus-visible:border-accent focus-visible:outline-1 focus-visible:outline-accent"
        />
      )}
    </EditorField>
  );
}
