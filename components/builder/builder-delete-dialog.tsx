import { Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import type { DeleteDialogData, DeleteDialogEvents } from "@/lib/builder-fixture";
import { deleteDialogBody } from "@/lib/delete-dialog-body";

export type BuilderDeleteDialogProps = DeleteDialogData &
  DeleteDialogEvents & {
    open?: boolean;
  };

/** Asks before the resume is deleted, naming whose it is. */
export function BuilderDeleteDialog({ fullName, open }: BuilderDeleteDialogProps) {
  const { before, name, after } = deleteDialogBody(fullName);
  return (
    <ConfirmDialog
      open={open}
      icon={<Trash2 aria-hidden="true" className="size-5" />}
      title="Delete this resume?"
    >
      {before}
      {name !== null && <strong className="font-medium wrap-anywhere text-foreground">{name}</strong>}
      {after}
    </ConfirmDialog>
  );
}
