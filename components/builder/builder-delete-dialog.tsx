import { ArrowDownToLine, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import type { DeleteDialogData, DeleteDialogEvents } from "@/lib/builder-fixture";
import { deleteDialogBody } from "@/lib/delete-dialog-body";

export type BuilderDeleteDialogProps = DeleteDialogData &
  DeleteDialogEvents & {
    open?: boolean;
  };

/** Asks before the resume is deleted, naming whose it is, and offers to export it first. */
export function BuilderDeleteDialog({ fullName, open, onCancel, onExportAndDelete, onDelete }: BuilderDeleteDialogProps) {
  const { before, name, after } = deleteDialogBody(fullName);
  return (
    <ConfirmDialog
      open={open}
      icon={<Trash2 aria-hidden="true" className="size-5" />}
      title="Delete this resume?"
      cancelLabel="Cancel"
      onCancel={onCancel}
      actions={
        <>
          <button
            type="button"
            onClick={onExportAndDelete}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-border px-3.75 text-dialog-action font-semibold hover:border-subtle"
          >
            <ArrowDownToLine aria-hidden="true" className="size-3.5" />
            Export &amp; delete
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="inline-flex h-8.5 items-center rounded-xl bg-danger-strong px-3.75 text-dialog-action font-bold text-paper hover:bg-danger"
          >
            Delete
          </button>
        </>
      }
    >
      {before}
      {name !== null && <strong className="font-medium wrap-anywhere text-foreground">{name}</strong>}
      {after}
    </ConfirmDialog>
  );
}
