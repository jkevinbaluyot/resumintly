import { ArrowDownToLine, Trash2 } from "lucide-react";
import { ConfirmDialog, dialogDangerAction, dialogSecondaryAction } from "@/components/confirm-dialog";
import type { DeleteDialogData, DeleteDialogEvents } from "@/lib/builder-fixture";
import { deleteDialogBody } from "@/lib/delete-dialog-body";

export type BuilderDeleteDialogProps = DeleteDialogData &
  DeleteDialogEvents & {
    open?: boolean;
    /** Greys out Export & delete, for while the export it needs isn't available. */
    exportAndDeleteDisabled?: boolean;
    /** Shown below the body, for when Export & delete couldn't export the resume. */
    error?: string;
  };

/** Asks before the resume is deleted, naming whose it is, and offers to export it first. */
export function BuilderDeleteDialog({
  fullName,
  open,
  exportAndDeleteDisabled = false,
  error,
  onCancel,
  onExportAndDelete,
  onDelete,
}: BuilderDeleteDialogProps) {
  const { before, name, after } = deleteDialogBody(fullName);
  return (
    <ConfirmDialog
      open={open}
      icon={<Trash2 aria-hidden="true" className="size-5" />}
      title="Delete this resume?"
      cancelLabel="Cancel"
      onCancel={onCancel}
      error={error}
      actions={
        <>
          <button
            type="button"
            onClick={onExportAndDelete}
            disabled={exportAndDeleteDisabled}
            className={dialogSecondaryAction}
          >
            <ArrowDownToLine aria-hidden="true" className="size-3.5" />
            Export &amp; delete
          </button>
          <button type="button" onClick={onDelete} className={dialogDangerAction}>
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
