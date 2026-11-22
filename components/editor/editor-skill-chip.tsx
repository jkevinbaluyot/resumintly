import { GripVertical, X } from "lucide-react";

export type SkillChipProps = {
  /** What the chip's input is called, such as "Languages skill 1". */
  inputName: string;
  /** What the chip's remove button is called, such as "Remove TypeScript from Languages". */
  removeName: string;
  value: string;
  onChange: (text: string) => void;
  onRemove: () => void;
};

/** A skill of a category, in its <ul>: a small pill with a drag handle, the skill's input and a remove button. */
export function SkillChip({ inputName, removeName, value, onChange, onRemove }: SkillChipProps) {
  return (
    <li className="inline-flex h-6.5 items-center gap-0.5 rounded-full bg-accent/15 pr-px pl-2 text-sm text-accent">
      {/* Decorative until skills can be dragged. */}
      <GripVertical aria-hidden="true" className="size-3 shrink-0 text-accent/70" />
      {/* Sized to its text; `size` does it in browsers without field-sizing, and keeps an empty chip a character wide. */}
      <input
        type="text"
        aria-label={inputName}
        value={value}
        size={Math.max(value.length, 1)}
        onChange={(event) => onChange(event.target.value)}
        className="field-sizing-content min-w-2 bg-transparent text-accent outline-none"
      />
      {/* A 24 px target (WCAG 2.5.8) around the small ×: it fills the pill's height, so the pill needs no right padding. */}
      <button
        type="button"
        aria-label={removeName}
        onClick={onRemove}
        className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-accent/70 hover:text-foreground"
      >
        <X aria-hidden="true" className="size-3" />
      </button>
    </li>
  );
}
