import { z } from "zod";
import type { PersistStorage, StorageValue } from "zustand/middleware";
import type { Resume } from "./resume-schema.ts";

/** localStorage key holding the saved resume. */
export const RESUME_STORAGE_KEY = "resume";
/** localStorage key holding the last saved value that could not be restored. */
export const RESUME_RECOVERY_KEY = "resume:recovery";
/** Milliseconds without edits before the resume is written. */
export const AUTOSAVE_DELAY_MS = 500;

/** Whether the resume is being saved: "unavailable" when localStorage is missing, blocked or full. */
export type StorageStatus = "ok" | "unavailable";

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
  /** Whether the last access to localStorage worked. */
  getStatus: () => StorageStatus;
  /** Calls `listener` when the status changes. Returns a function that stops it. */
  subscribe: (listener: () => void) => () => void;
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
 * Without a `storage`, or when it throws (blocked or full), nothing is written, the
 * resume lives in memory only and the status is "unavailable" until a write works again.
 */
export function createResumeStorage(
  storage: Storage | undefined,
  { delayMs = AUTOSAVE_DELAY_MS }: ResumeStorageOptions = {},
): ResumeStorage {
  let pending: { name: string; value: StorageValue<unknown> } | undefined;
  let lastRead: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let status: StorageStatus = storage === undefined ? "unavailable" : "ok";
  const listeners = new Set<() => void>();

  function setStatus(next: StorageStatus) {
    if (next === status) {
      return;
    }
    status = next;
    for (const listener of listeners) {
      listener();
    }
  }

  /** Runs a localStorage call. A throw (blocked, full) marks storage unavailable instead. */
  function attempt<T>(access: (storage: Storage) => T): T | undefined {
    if (storage === undefined) {
      return undefined;
    }
    try {
      return access(storage);
    } catch {
      setStatus("unavailable");
      return undefined;
    }
  }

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
    attempt((storage) => {
      storage.setItem(name, JSON.stringify(value));
      setStatus("ok");
    });
  }

  function keepForRecovery() {
    if (lastRead === null) {
      return;
    }
    const raw = lastRead;
    // A failed copy only marks storage unavailable: better than failing to open the builder.
    attempt((storage) => storage.setItem(RESUME_RECOVERY_KEY, raw));
  }

  return {
    getItem: (name) => {
      lastRead = attempt((storage) => storage.getItem(name)) ?? null;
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
      attempt((storage) => storage.removeItem(name));
    },
    flush,
    keepForRecovery,
    getStatus: () => status,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
