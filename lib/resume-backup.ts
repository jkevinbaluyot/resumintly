import { RESUME_BACKUP_KEY, getLocalStorage } from "./resume-storage.ts";
import { ResumeSchema, type Resume } from "./resume-schema.ts";

/**
 * Keeps `resume` under the backup key, replacing any earlier backup. Returns whether it was
 * written: false when localStorage is missing, blocked or full, so the caller can say so.
 */
export function saveResumeBackup(resume: Resume, storage: Storage | null | undefined = getLocalStorage()): boolean {
  if (!storage) {
    return false;
  }
  try {
    storage.setItem(RESUME_BACKUP_KEY, JSON.stringify(resume));
    return true;
  } catch {
    return false;
  }
}

/** The backed-up resume, or null when there is none, it can't be read or it is not a valid resume. */
export function readResumeBackup(storage: Storage | null | undefined = getLocalStorage()): Resume | null {
  if (!storage) {
    return null;
  }
  try {
    const raw = storage.getItem(RESUME_BACKUP_KEY);
    if (raw === null) {
      return null;
    }
    const parsed = ResumeSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Deletes the backup. Does nothing when localStorage is missing or blocked. */
export function clearResumeBackup(storage: Storage | null | undefined = getLocalStorage()): void {
  try {
    storage?.removeItem(RESUME_BACKUP_KEY);
  } catch {
    // Nothing to clear if storage can't be reached.
  }
}
