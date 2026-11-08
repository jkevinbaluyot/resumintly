"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

export type ConfirmDialogProps = {
  open?: boolean;
  icon: ReactNode;
  title: string;
  children: ReactNode;
  cancelLabel: string;
  onCancel: () => void;
  actions: ReactNode;
  /** Shown as an alert between the body and the buttons. Nothing is shown when unset or empty. */
  error?: string;
};

const action = "inline-flex items-center gap-2 rounded-xl px-3.75 text-dialog-action";
/** For a ghost button in `actions`, styled like the cancel button. Fades when disabled. */
export const dialogSecondaryAction = `${action} h-9 border border-border font-semibold hover:border-subtle disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-border`;
/** For the button in `actions` that does the destructive thing. */
export const dialogDangerAction = `${action} h-8.5 bg-danger-strong font-bold text-paper hover:bg-danger-hover`;

/**
 * A modal question on a native <dialog>: an icon tile, a title, a body, the cancel button on the
 * left and `actions` on the right. Closed unless `open`.
 */
export function ConfirmDialog({
  open = false,
  icon,
  title,
  children,
  cancelLabel,
  onCancel,
  actions,
  error,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const bodyId = useId();

  // Only showModal() puts a dialog in the top layer with a backdrop, so `open` isn't passed as the attribute.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    // No display utility here: it would override the closed dialog's display: none.
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      // Escape would close the dialog with `open` still true, so it couldn't open again; the
      // parent closes it through onCancel instead.
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      className="m-auto w-120 max-w-[calc(100vw-2rem)] rounded-3xl border border-border bg-surface p-7 text-foreground shadow-2xl backdrop:bg-ink/70 backdrop:backdrop-blur-xs print:hidden"
    >
      <span className="flex size-12 items-center justify-center rounded-2xl bg-danger-strong/20 text-danger">
        {icon}
      </span>
      <h2 id={titleId} className="mt-3.5 font-display text-2xl">
        {title}
      </h2>
      <p id={bodyId} className="mt-2 text-dialog-body leading-[1.55] text-muted">
        {children}
      </p>
      {/* Outside the body, so the dialog's description stays the body alone. */}
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
      <div className="mt-6.5 flex flex-wrap items-center justify-between gap-2.5">
        <button type="button" onClick={onCancel} className={dialogSecondaryAction}>
          {cancelLabel}
        </button>
        <div className="ml-auto flex flex-wrap items-center gap-2.5">{actions}</div>
      </div>
    </dialog>
  );
}
