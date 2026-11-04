import { Plus } from "lucide-react";

export type AddButtonProps = {
  label: string;
  onClick: () => void;
};

/** The dashed button under an editor list, which adds a row. */
export function AddButton({ label, onClick }: AddButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-subtle/40 text-sm font-semibold text-accent hover:border-subtle"
    >
      <Plus aria-hidden="true" className="size-3.5" />
      {label}
    </button>
  );
}
