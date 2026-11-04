"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

export type ConfirmDialogProps = {
  open?: boolean;
  icon: ReactNode;
  title: string;
  children: ReactNode;
};

/**
 * A modal question on a native <dialog>: an icon tile, a title and a body. Closed unless `open`.
 */
export function ConfirmDialog({ open = false, icon, title, children }: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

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
      className="m-auto w-120 max-w-[calc(100vw-2rem)] rounded-3xl border border-border bg-surface p-7 text-foreground shadow-2xl backdrop:bg-ink/70 backdrop:backdrop-blur-xs print:hidden"
    >
      <span className="flex size-12 items-center justify-center rounded-2xl bg-danger-strong/20 text-danger">
        {icon}
      </span>
      <h2 id={titleId} className="mt-3.5 font-display text-2xl">
        {title}
      </h2>
      <p className="mt-2 text-[14.5px] leading-[1.55] text-muted">{children}</p>
    </dialog>
  );
}
