import { Plus } from "lucide-react";

export type AddButtonProps = {
  label: string;
};

/** The dashed button under an editor list, which adds a row. */
export function AddButton({ label }: AddButtonProps) {
  return (
    <button
      type="button"
      className="inline-flex h-8 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border text-sm font-medium text-accent hover:border-subtle"
    >
      <Plus aria-hidden="true" className="size-3.5" />
      {label}
    </button>
  );
}
