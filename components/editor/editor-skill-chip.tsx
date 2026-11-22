export type SkillChipProps = {
  /** What the chip's input is called, such as "Languages skill 1". */
  inputName: string;
  value: string;
  onChange: (text: string) => void;
};

/** A skill of a category, in its <ul>: a small pill holding the skill's input. */
export function SkillChip({ inputName, value, onChange }: SkillChipProps) {
  return (
    <li className="inline-flex h-6.5 items-center gap-1 rounded-full bg-accent/15 px-2.5 text-sm text-accent">
      <input
        type="text"
        aria-label={inputName}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-w-0 bg-transparent text-accent outline-none"
      />
    </li>
  );
}
