import { z } from "zod";
import type { PersistStorage, StorageValue } from "zustand/middleware";
import type { Resume } from "./resume-schema.ts";

/** localStorage key holding the saved resume. */
export const RESUME_STORAGE_KEY = "resume";
/** localStorage key holding the last saved value that could not be restored. */
export const RESUME_RECOVERY_KEY = "resume:recovery";
/** Milliseconds without edits before the resume is written. */
export const AUTOSAVE_DELAY_MS = 500;

/** The slice of store state that is persisted. */
export type PersistedResume = { resume: Resume };

/**
 * What persist writes and reads back. The state read back is not trusted: it may be
 * from an older version or edited by hand, so the store validates it while rehydrating.
 */
export type ResumeStorage = PersistStorage<unknown> & {
  /** Writes a pending save right away instead of waiting for the delay. */
  flush: () => void;
  /**
   * Copies the raw value last read from storage to the recovery key, so the next
   * autosave does not lose it. Call it when that value cannot be restored.
   */
  keepForRecovery: () => void;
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

/** The envelope persist writes around the state. The state itself is checked by the store. */
const StoredValueSchema = z.object({
  state: z.record(z.string(), z.unknown()),
  version: z.number().optional(),
});

/**
 * Turns the raw string saved under the storage key back into the value persist wrote.
 * Returns undefined when it is not JSON or not shaped like a persist value.
 */
function parseStoredValue(raw: string): StorageValue<unknown> | undefined {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return undefined;
  }
  const parsed = StoredValueSchema.safeParse(json);
  return parsed.success ? parsed.data : undefined;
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
  let pending: { name: string; value: StorageValue<unknown> } | undefined;
  let lastRead: string | null = null;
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

  function keepForRecovery() {
    if (lastRead === null) {
      return;
    }
    try {
      storage?.setItem(RESUME_RECOVERY_KEY, lastRead);
    } catch {
      // Losing the copy is better than failing to open the builder.
    }
  }

  return {
    getItem: (name) => {
      lastRead = storage?.getItem(name) ?? null;
      if (lastRead === null) {
        return null;
      }
      const value = parseStoredValue(lastRead);
      if (value === undefined) {
        keepForRecovery();
        return null;
      }
      return value;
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
    keepForRecovery,
  };
}
