export type SwitchProps = {
  /** The switch's accessible name, the same whether it is on or off: "Show Summary". */
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
};

/** An on/off switch: a button with the switch role, its state in aria-checked. */
export function Switch({ label, checked, onChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="inline-flex h-4.5 w-8 shrink-0 items-center rounded-full bg-subtle/40 p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-checked:bg-accent"
    >
      <span
        aria-hidden="true"
        className={`size-3.5 rounded-full bg-foreground transition-transform ${checked ? "translate-x-3.5" : ""}`}
      />
    </button>
  );
}
