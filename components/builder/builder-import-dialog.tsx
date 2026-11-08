import { ArrowDownToLine, ArrowUpToLine } from "lucide-react";
import { ConfirmDialog, dialogDangerAction, dialogSecondaryAction } from "@/components/confirm-dialog";

export type BuilderImportDialogProps = {
  open?: boolean;
  onCancel: () => void;
  onExportAndImport: () => void;
  onReplace: () => void;
  /** Shown below the body, for when Export & import couldn't export the resume. */
  error?: string;
};

/** Asks before an imported file replaces the resume, and offers to export the current one first. */
export function BuilderImportDialog({ open, onCancel, onExportAndImport, onReplace, error }: BuilderImportDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      icon={<ArrowUpToLine aria-hidden="true" className="size-5" />}
      title="Replace your resume with this file?"
      cancelLabel="Cancel"
      onCancel={onCancel}
      error={error}
      actions={
        <>
          <button type="button" onClick={onExportAndImport} className={dialogSecondaryAction}>
            <ArrowDownToLine aria-hidden="true" className="size-3.5" />
            Export &amp; import
          </button>
          <button type="button" onClick={onReplace} className={dialogDangerAction}>
            Replace
          </button>
        </>
      }
    >
      The file is a valid resume. Importing it replaces the resume in this browser. Export your current resume as
      JSON first if you want to keep a copy.
    </ConfirmDialog>
  );
}
