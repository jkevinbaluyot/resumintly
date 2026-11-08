"use client";

import { useEffect, useEffectEvent, useRef, type FocusEvent, type Ref } from "react";

export type BuilderUndoToastProps = {
  /** Whether the message and its Undo import button are visible. */
  shown: boolean;
  /** Whether the replaced resume was backed up in localStorage. When it wasn't, the toast says so. */
  backupSaved: boolean;
  /** Whether the imported resume was saved in localStorage. When it wasn't, the toast says so. */
  importSaved: boolean;
  /**
   * Changes with each import. The message is replaced when it does, so screen readers announce an
   * import made while the toast shows even when the text is the same.
   */
  importId?: number;
  /** Called when the user clicks Undo import. */
  onUndo: () => void;
  /** Called with true while the pointer is over the toast or focus is in it, and false once neither is. */
  onPauseChange?: (paused: boolean) => void;
  /** Set to the toast's outer element, so the caller can tell whether focus is in it. */
  ref?: Ref<HTMLDivElement>;
};

/**
 * Tells the user their resume was replaced by an import and offers to undo it. Only the message is
 * in the live region, which is always rendered so screen readers announce the text when it arrives;
 * the Undo import button sits beside it, so it isn't read out as part of the message.
 */
export function BuilderUndoToast({ shown, backupSaved, importSaved, importId, onUndo, onPauseChange, ref }: BuilderUndoToastProps) {
  const hovered = useRef(false);
  const focused = useRef(false);
  const card = useRef<HTMLDivElement>(null);

  function report() {
    onPauseChange?.(hovered.current || focused.current);
  }

  // A toast shown under a pointer that doesn't move gets no mouseenter, so whether it is hovered is
  // read when it shows.
  const reportHoverOnShow = useEffectEvent(() => {
    hovered.current = card.current?.matches(":hover") ?? false;
    if (hovered.current) report();
  });

  // A hidden toast is neither hovered nor focused, whatever the last events said.
  useEffect(() => {
    if (shown) {
      reportHoverOnShow();
    } else {
      hovered.current = false;
      focused.current = false;
    }
  }, [shown]);

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    focused.current = false;
    report();
  }

  return (
    <div ref={ref} className="pointer-events-none fixed inset-x-0 bottom-6 flex justify-center px-4 print:hidden">
      <div
        ref={card}
        className={
          shown
            ? "pointer-events-auto flex items-center gap-4 rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground shadow-lg"
            : undefined
        }
        onMouseEnter={() => {
          hovered.current = true;
          report();
        }}
        onMouseLeave={() => {
          hovered.current = false;
          report();
        }}
        onFocus={() => {
          focused.current = true;
          report();
        }}
        onBlur={handleBlur}
      >
        <p role="status">
          {shown && (
            <span key={importId}>
              {importSaved ? "Resume imported." : "Resume imported, but it couldn't be saved in this browser."}
              {!backupSaved && " Your previous resume couldn't be backed up in this browser, so undo it now if you need it."}
            </span>
          )}
        </p>
        {shown && (
          <button
            type="button"
            onClick={onUndo}
            className="rounded-md px-2 py-1 font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent"
          >
            Undo import
          </button>
        )}
      </div>
    </div>
  );
}
