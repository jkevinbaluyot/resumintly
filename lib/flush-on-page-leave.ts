/** The parts of `window` and `document` used to notice the page going away. */
export type PageTargets = {
  window: EventTarget;
  document: EventTarget & { visibilityState: DocumentVisibilityState };
};

/**
 * Calls `flush` when the page is hidden, closed or reloaded, so an edit still waiting
 * for the autosave delay is saved. Returns a function that stops listening and flushes
 * once more, for client-side navigation away, which fires none of these events.
 */
export function flushOnPageLeave(
  flush: () => void,
  { window: win, document: doc }: PageTargets,
): () => void {
  const flushWhenHidden = () => {
    if (doc.visibilityState === "hidden") {
      flush();
    }
  };
  win.addEventListener("pagehide", flush);
  doc.addEventListener("visibilitychange", flushWhenHidden);
  return () => {
    win.removeEventListener("pagehide", flush);
    doc.removeEventListener("visibilitychange", flushWhenHidden);
    flush();
  };
}
