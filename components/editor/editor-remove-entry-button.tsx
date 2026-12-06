import { Trash2 } from "lucide-react";

export type RemoveEntryButtonProps = {
  /** What the button calls the entry, such as the collapsed row's name. Blank is "untitled entry". */
  name: string;
  onRemove: () => void;
};

/** The red outlined button at the bottom of an expanded entry, which removes it. */
export function RemoveEntryButton({ name, onRemove }: RemoveEntryButtonProps) {
  return (
    <div className="flex justify-end border-t border-border pt-3">
      <button
        type="button"
        aria-label={`Remove ${name.trim() || "untitled entry"}`}
        onClick={onRemove}
        className="inline-flex h-8 items-center justify-center gap-1.5 rounded-xl border border-danger px-3 text-sm font-semibold text-danger-strong hover:bg-danger/10"
      >
        <Trash2 aria-hidden="true" className="size-3.5" />
        Remove
      </button>
    </div>
  );
}
