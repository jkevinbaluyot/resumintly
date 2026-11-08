---
ticket: slfiuikemvn5wjnw
branch: slfiuikemvn5wjnw-import-json-resume-validation
base: main
---

# Import a JSON resume with validation

## What changed

The builder's Import JSON button opens a file picker (`.json`). A chosen file goes through `readResumeFile(file)`: size check (over 1 MB is rejected before reading), JSON parse, a version probe (`schemaVersion` above the app's version says the file is from a newer version), `migrateResume`, then `ResumeSchema.safeParse`. A valid file replaces the resume through the new `replaceResume` store action; any failure shows a friendly message in the header (`role="alert"`) and leaves the resume as it was. A schema failure names only the first problem, in words, e.g. "header › full name is missing".

## Why it's built this way

- `readResumeFile` has no React or store dependency, so the landing page's import button can call it as is. It returns `{ ok: true, resume } | { ok: false, error }` and never throws.
- The version is probed with a small Zod schema before the full schema runs, as `ResumeSchema` only accepts `schemaVersion: RESUME_SCHEMA_VERSION` (now an exported constant in `lib/resume-schema.ts`); otherwise a newer file would read as a plain schema failure.
- `migrateResume(data, fromVersion)` in `lib/resume-schema.ts` is the one place resume upgrades go. It is keyed on the resume's `schemaVersion`, not the persist store version. The store runs the saved resume through it in persist's `merge`, not `migrate`: persist calls `migrate` only when the store version changes, so a `schemaVersion` bump alone would never reach it. It is the identity today.
- Plain-words errors: messages the schema sets itself (accent color, section order, link URL) are kept, prefixed only with where the field sits, as the message already names it; Zod's default wording is replaced. Paths read as lowercase words, array items from 1. A bad item `id` reports the item as damaged, since ids never show in the editor.
- `migrateResume` is wrapped in a try/catch on import, as on load, so a failed upgrade is an import error, not a rejected promise.
- The handler drops a file whose read finishes after the resume was deleted (`leavingRef`), so the import can't save it back.
- The file input is hidden and rendered by the frame, outside the header, and the error is an optional `importError` prop, so the button markup is unchanged. The handler follows `handleExportJson`: it reads the store at event time and does nothing before the saved resume is read back.
- The editor pane still shows fixture data at this point, so the round trip is proven through the store, the preview and the full name.

## Key files

- `lib/resume-import.ts`: `readResumeFile`, `MAX_IMPORT_BYTES`, `ImportResult`.
- `lib/resume-schema.ts`: `migrateResume`, `RESUME_SCHEMA_VERSION`.
- `lib/resume-store.ts`: `replaceResume`, and the `merge` that migrates saved resumes.
- `components/builder/builder-frame.tsx`: `handleImportJson`, `handleImportFile`, `importError` state.

## Watch out for

- No test proves migration runs before validation, on import or on load: with only version 1, `migrateResume` changes nothing. Add both tests with the first real migration.
- A file picked before the saved resume is read back is dropped silently, and an earlier error stays on screen.
- Two quick picks can finish out of order; the last read to finish wins.
- A file read failure (`file.text()` rejecting) is reported as "isn't valid JSON".
- The error has no dismiss and clears only on the next import; long messages may crowd the header row.
- Confirm, backup and undo belong to "Make JSON imports reversible": an import replaces the resume straight away.
