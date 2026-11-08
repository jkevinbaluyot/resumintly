import { ResumeSchema, type Resume } from "./resume-schema.ts";

/** sessionStorage key holding the resume imported on the landing page, for the builder to open. */
export const RESUME_IMPORT_KEY = "resume:import";

/** Returns the browser's sessionStorage, or undefined when there is none or it is blocked. */
function getSessionStorage(): Storage | undefined {
  try {
    return globalThis.sessionStorage ?? undefined;
  } catch {
    return undefined;
  }
}

/**
 * Leaves the builder the resume imported on the landing page. Returns false when sessionStorage
 * is missing, blocked or full: the builder couldn't get the resume, so the page must not go there.
 */
export function stashImport(resume: Resume, storage: Storage | null | undefined = getSessionStorage()): boolean {
  if (!storage) {
    return false;
  }
  try {
    storage.setItem(RESUME_IMPORT_KEY, JSON.stringify(resume));
    return true;
  } catch {
    return false;
  }
}

/**
 * Takes the resume left by the landing page, clearing it so it is read once. Returns null when
 * there is none, when sessionStorage is missing or blocked, when it can't be cleared (it would
 * be imported again on every visit), or when it isn't a valid resume.
 */
export function takeImport(storage: Storage | null | undefined = getSessionStorage()): Resume | null {
  if (!storage) {
    return null;
  }
  try {
    const raw = storage.getItem(RESUME_IMPORT_KEY);
    if (raw === null) {
      return null;
    }
    storage.removeItem(RESUME_IMPORT_KEY);
    const parsed = ResumeSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
