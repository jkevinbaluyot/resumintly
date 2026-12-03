import { z } from "zod";
import type { PersistStorage, StorageValue } from "zustand/middleware";
import { ResumeSchema, type Resume } from "./resume-schema.ts";

/** localStorage key holding the saved resume. */
export const RESUME_STORAGE_KEY = "resume";
/** localStorage key holding the last saved value that could not be restored. */
export const RESUME_RECOVERY_KEY = "resume:recovery";
/** localStorage key holding the resume an import replaced, so the import can be undone. */
export const RESUME_BACKUP_KEY = "resume:backup";
/** Version of the persisted shape. Bump it, and handle the old version in the store's `migrate`, when it changes. Resume format upgrades go in `migrateResume` instead. */
export const RESUME_STORE_VERSION = 1;
/** Milliseconds without edits before the resume is written. */
export const AUTOSAVE_DELAY_MS = 500;

/**
 * Whether the resume is saved: "ok" when nothing is waiting to be written, "saving" while an edit
 * waits for the autosave, "unsaved" when a read found no saved resume and nothing is written yet,
 * "recovered" when a saved value couldn't be restored (or read) and was copied to the recovery key, until
 * the next write after the copy works,
 * "unavailable" when localStorage is missing, blocked or full.
 */
export type StorageStatus = "ok" | "saving" | "unsaved" | "recovered" | "unavailable";

/** The slice of store state that is persisted. */
export const PersistedResumeSchema = z.object({ resume: ResumeSchema });
export type PersistedResume = z.infer<typeof PersistedResumeSchema>;

/**
 * What persist writes and reads back. The state read back is not trusted: it may be
 * from an older version or edited by hand, so the store validates it while rehydrating.
 * A saved value that is not JSON, not shaped like a persist value or from a newer
 * version is read back as `UNREADABLE_VALUE`, which fails that validation.
 */
export type ResumeStorage = PersistStorage<unknown> & {
  /**
   * Writes a pending save right away instead of waiting for the delay. Returns whether the resume
   * is saved: false while an edit is still waiting to be written (storage blocked, full or unread).
   */
  flush: () => boolean;
  /**
   * Keeps `resume` under the import backup key, replacing any earlier backup. Returns whether it was
   * written. A failure doesn't change the status, which is about saving the resume itself.
   */
  saveBackup: (resume: Resume) => boolean;
  /** Deletes the import backup. Does nothing when storage can't be reached. */
  clearBackup: () => void;
  /**
   * Copies the raw value last read from storage to the recovery key, so the next
   * autosave does not lose it. Call it when that value cannot be restored.
   */
  keepForRecovery: () => void;
  /**
   * Whether the last read found a saved resume, or failed on a storage that exists (one may be there).
   * False before any read, with no storage, and after the resume is deleted.
   */
  hasSavedResume: () => boolean;
  /** Whether the last access to localStorage worked, and whether an edit is still waiting to be written. */
  getStatus: () => StorageStatus;
  /** Calls `listener` when the status changes. Returns a function that stops it. */
  subscribe: (listener: () => void) => () => void;
};

export type ResumeStorageOptions = {
  delayMs?: number;
};

/** Read back in place of a saved value that can't be parsed. Its empty state is not a resume. */
const UNREADABLE_VALUE: StorageValue<unknown> = { state: {} };

/** Returns the browser's localStorage, or undefined when there is none or it is blocked. */
export function getLocalStorage(): Storage | undefined {
  try {
    return globalThis.localStorage ?? undefined;
  } catch {
    return undefined;
  }
}

/** Returns the browser's sessionStorage, or undefined when there is none or it is blocked. */
export function getSessionStorage(): Storage | undefined {
  try {
    return globalThis.sessionStorage ?? undefined;
  } catch {
    return undefined;
  }
}

/**
 * The envelope persist writes around the state. The state itself is checked by the store.
 * A newer version can't be migrated back, so it is not readable.
 */
const StoredValueSchema = z.object({
  state: z.record(z.string(), z.unknown()),
  version: z.number().max(RESUME_STORE_VERSION).optional(),
});

/**
 * Turns the raw string saved under the storage key back into the value persist wrote.
 * Returns undefined when it is not JSON, not shaped like a persist value or from a
 * newer version.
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
 * A failed write stays pending, so the next flush retries it. After a failed read, nothing
 * is written until a read works, and a saved value then found is copied to the recovery key.
 */
export function createResumeStorage(
  storage: Storage | undefined,
  { delayMs = AUTOSAVE_DELAY_MS }: ResumeStorageOptions = {},
): ResumeStorage {
  let pending: { name: string; value: StorageValue<unknown> } | undefined;
  let lastRead: string | null = null;
  // A raw value whose copy to the recovery key failed. Until it is copied, the main key is not overwritten.
  let recoveryPending: string | undefined;
  // The key whose read failed. Until a read of it works, the main key is not overwritten.
  let unreadName: string | undefined;
  // A recovery copy made by a flush: the write that follows reports "recovered", not "ok", so the user is told.
  let recoveryUntold = false;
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

  function flush(): boolean {
    cancel();
    if (pending === undefined) {
      return true;
    }
    if (unreadName !== undefined && !retryFailedRead(unreadName)) {
      // Keep the edit pending in memory: writing it now could lose a value never read.
      return false;
    }
    if (recoveryPending !== undefined) {
      if (!copyToRecovery(recoveryPending)) {
        // Keep the edit pending in memory: writing it now would lose the raw value.
        return false;
      }
      recoveryUntold = true;
    }
    const { name, value } = pending;
    attempt((storage) => {
      storage.setItem(name, JSON.stringify(value));
      // Only now: an edit whose write failed stays pending, so the next flush retries it.
      pending = undefined;
      setStatus(recoveryUntold ? "recovered" : "ok");
      recoveryUntold = false;
    });
    return pending === undefined;
  }

  function saveBackup(resume: Resume): boolean {
    if (storage === undefined) {
      return false;
    }
    try {
      storage.setItem(RESUME_BACKUP_KEY, JSON.stringify(resume));
      return true;
    } catch {
      return false;
    }
  }

  function clearBackup() {
    try {
      storage?.removeItem(RESUME_BACKUP_KEY);
    } catch {
      // Nothing to clear if storage can't be reached.
    }
  }

  /**
   * Retries a read that failed at load. Returns false when it fails again. A value found was
   * never restored, so it is kept for the recovery key: the write that follows replaces it.
   */
  function retryFailedRead(name: string): boolean {
    const read = attempt((storage) => ({ raw: storage.getItem(name) }));
    if (read === undefined) {
      return false;
    }
    unreadName = undefined;
    if (read.raw !== null) {
      recoveryPending = read.raw;
    }
    return true;
  }

  /** Copies `raw` to the recovery key. Returns false, and remembers `raw` to retry, when that fails. */
  function copyToRecovery(raw: string): boolean {
    const copied = attempt((storage) => {
      storage.setItem(RESUME_RECOVERY_KEY, raw);
      return true;
    });
    recoveryPending = copied ? undefined : raw;
    return copied === true;
  }

  function keepForRecovery() {
    if (lastRead === null) {
      return;
    }
    // A failed copy only marks storage unavailable: better than failing to open the builder.
    // It is retried before the next write to the main key.
    if (copyToRecovery(lastRead)) {
      setStatus("recovered");
    }
  }

  return {
    getItem: (name) => {
      // Rehydrating replaces the state in memory, so an edit still waiting to be written
      // is stale; writing it later would overwrite the value read here.
      cancel();
      pending = undefined;
      const read = attempt((storage) => ({ raw: storage.getItem(name) }));
      unreadName = read === undefined ? name : undefined;
      lastRead = read?.raw ?? null;
      // "unavailable" stays until a write works. A value that can't be restored becomes "recovered" in keepForRecovery.
      if (read !== undefined && status !== "unavailable") {
        setStatus(lastRead === null ? "unsaved" : "ok");
      }
      if (lastRead === null) {
        return null;
      }
      return parseStoredValue(lastRead) ?? UNREADABLE_VALUE;
    },
    setItem: (name, value) => {
      pending = { name, value };
      // "unavailable" and "recovered" stay until a write works: the storage notice doesn't flicker during a retry,
      // and the recovery message isn't dropped before the edit is written.
      if (status !== "unavailable" && status !== "recovered") {
        setStatus("saving");
      }
      cancel();
      timer = setTimeout(flush, delayMs);
    },
    // Deleting the resume also deletes its recovery copy and import backup, so nothing of it is left behind.
    removeItem: (name) => {
      cancel();
      pending = undefined;
      lastRead = null;
      recoveryPending = undefined;
      recoveryUntold = false;
      unreadName = undefined;
      attempt((storage) => {
        storage.removeItem(name);
        storage.removeItem(RESUME_RECOVERY_KEY);
        storage.removeItem(RESUME_BACKUP_KEY);
        // "ok" without a write: the only caller, clearResume, flushes the empty resume right after.
        setStatus("ok");
      });
    },
    flush,
    saveBackup,
    clearBackup,
    keepForRecovery,
    // A value that exists but could not be read (the read threw) counts: it may be a saved resume.
    hasSavedResume: () => lastRead !== null || (storage !== undefined && unreadName !== undefined),
    getStatus: () => status,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
