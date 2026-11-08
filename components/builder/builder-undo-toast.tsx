export type BuilderUndoToastProps = {
  /** Whether the message and its Undo import button are visible. */
  shown: boolean;
  /** Whether the replaced resume was backed up in localStorage. When it wasn't, the toast says so. */
  backupSaved: boolean;
  /** Called when the user clicks Undo import. */
  onUndo: () => void;
};

/**
 * Tells the user their resume was replaced by an import and offers to undo it. The live region
 * is always rendered, so screen readers announce the text when it arrives.
 */
export function BuilderUndoToast({ shown, backupSaved, onUndo }: BuilderUndoToastProps) {
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-6 flex justify-center px-4 print:hidden">
      {shown && (
        <div className="pointer-events-auto flex items-center gap-4 rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground shadow-lg">
          <p>
            Resume imported.
            {!backupSaved && " Your previous resume couldn't be backed up in this browser, so undo it now if you need it."}
          </p>
          <button
            type="button"
            onClick={onUndo}
            className="rounded-md px-2 py-1 font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent"
          >
            Undo import
          </button>
        </div>
      )}
    </div>
  );
}
