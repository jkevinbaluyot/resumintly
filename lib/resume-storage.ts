import type { PersistStorage, StorageValue } from "zustand/middleware";
import type { Resume } from "./resume-schema.ts";

/** localStorage key holding the saved resume. */
export const RESUME_STORAGE_KEY = "resume";
/** Milliseconds without edits before the resume is written. */
export const AUTOSAVE_DELAY_MS = 500;

/** The slice of store state that is persisted. */
export type PersistedResume = { resume: Resume };

export type ResumeStorage = PersistStorage<PersistedResume> & {
  /** Writes a pending save right away instead of waiting for the delay. */
  flush: () => void;
};

export type ResumeStorageOptions = {
  delayMs?: number;
};

/** Returns the browser's localStorage, or undefined when there is none or it is blocked. */
export function getLocalStorage(): Storage | undefined {
  try {
    return globalThis.localStorage ?? undefined;
  } catch {
    return undefined;
  }
}

/**
 * Turns the raw string saved under the storage key back into the value persist wrote.
 * The resume inside is not checked here; the store validates it while rehydrating.
 */
function parseStoredValue(raw: string): StorageValue<PersistedResume> {
  return JSON.parse(raw) as StorageValue<PersistedResume>;
}

/**
 * Persist storage for the resume store. Writes are debounced: after a burst of
 * edits, only the latest value is written, once `delayMs` pass with no new edit.
 * Without a `storage`, nothing is written and the resume lives in memory only.
 */
export function createResumeStorage(
  storage: Storage | undefined,
  { delayMs = AUTOSAVE_DELAY_MS }: ResumeStorageOptions = {},
): ResumeStorage {
  let pending: { name: string; value: StorageValue<PersistedResume> } | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function cancel() {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
  }

  function flush() {
    cancel();
    if (pending === undefined) {
      return;
    }
    const { name, value } = pending;
    pending = undefined;
    storage?.setItem(name, JSON.stringify(value));
  }

  return {
    getItem: (name) => {
      const raw = storage?.getItem(name) ?? null;
      return raw === null ? null : parseStoredValue(raw);
    },
    setItem: (name, value) => {
      pending = { name, value };
      cancel();
      timer = setTimeout(flush, delayMs);
    },
    removeItem: (name) => {
      cancel();
      pending = undefined;
      storage?.removeItem(name);
    },
    flush,
  };
}
