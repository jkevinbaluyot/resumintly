/** sessionStorage key set when the resume is deleted, for the landing page to say so once. */
export const DELETED_NOTICE_KEY = "resume:deleted-notice";

/** Returns the browser's sessionStorage, or undefined when there is none or it is blocked. */
function getSessionStorage(): Storage | undefined {
  try {
    return globalThis.sessionStorage ?? undefined;
  } catch {
    return undefined;
  }
}

/**
 * Leaves the landing page a note that the resume was just deleted. Does nothing when
 * sessionStorage is missing, blocked or full: the delete goes on without the notice.
 */
export function markResumeDeleted(storage: Storage | null | undefined = getSessionStorage()): void {
  try {
    storage?.setItem(DELETED_NOTICE_KEY, "1");
  } catch {
    // No notice then; the resume is deleted all the same.
  }
}

/**
 * Whether the resume was just deleted, clearing the note so it is reported once. Returns
 * false when sessionStorage is missing or blocked, or when the note can't be cleared, as
 * a note that stays would be reported on every visit.
 */
export function takeResumeDeleted(storage: Storage | null | undefined = getSessionStorage()): boolean {
  if (!storage) {
    return false;
  }
  try {
    if (storage.getItem(DELETED_NOTICE_KEY) === null) {
      return false;
    }
    storage.removeItem(DELETED_NOTICE_KEY);
    return true;
  } catch {
    return false;
  }
}
