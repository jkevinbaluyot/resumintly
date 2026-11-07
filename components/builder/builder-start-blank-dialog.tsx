import { Eraser } from "lucide-react";
import { ConfirmDialog, dialogDangerAction } from "@/components/confirm-dialog";

export type BuilderStartBlankDialogProps = {
  open?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

/** Asks before the resume is replaced with a blank one, and suggests exporting it first. */
export function BuilderStartBlankDialog({ open, onCancel, onConfirm }: BuilderStartBlankDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      icon={<Eraser aria-hidden="true" className="size-5" />}
      title="Start a blank resume?"
      cancelLabel="Cancel"
      onCancel={onCancel}
      actions={
        <button type="button" onClick={onConfirm} className={dialogDangerAction}>
          Start blank
        </button>
      }
    >
      This clears the current resume from this browser, keeping only its accent colour. It can&apos;t be undone. Use
      Export JSON first if you want to keep a copy.
    </ConfirmDialog>
  );
}
