/** A callback that waits for a pause in calls. */
export type Debounced = {
  /** Calls back once `delayMs` pass with no further run; each run restarts the wait. */
  run: () => void;
  /** Drops a run still waiting, so nothing is called back. */
  cancel: () => void;
};

/**
 * Debounces `callback`: after a burst of runs, it is called once, `delayMs` after the
 * last one.
 */
export function debounce(callback: () => void, delayMs: number): Debounced {
  let timer: ReturnType<typeof setTimeout> | undefined;

  function cancel() {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
  }

  return {
    run: () => {
      cancel();
      timer = setTimeout(() => {
        timer = undefined;
        callback();
      }, delayMs);
    },
    cancel,
  };
}
