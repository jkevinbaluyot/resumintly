---
paths:
  - "lib/**/*.ts"
  - "**/*store*.ts"
  - "**/*schema*.ts"
---

# State and data rules

Zod 4 and Zustand 5 are installed. The resume schema lives in `lib/resume-schema.ts`.

The resume store is `lib/resume-store.ts` (`createResumeStore`, persist `version` 1 with a `migrate` stub; `merge` validates with `ResumeSchema`). Its storage is `lib/resume-storage.ts`: writes are debounced 500 ms to the localStorage key `resume`; when no `resume` key is stored, the builder starts from the example resume (a `createExampleResume()` copy from `lib/example-resume.ts`, passed as `initialResume` by the provider) and saves nothing until the first edit; a saved value that can't be restored (bad JSON, bad shape, a newer version, or a schema failure) is copied to `resume:recovery` and the store starts from the empty resume; `getStatus()` reports `"unsaved"` after a read that finds no `resume` key, `"recovered"` after a saved value that can't be restored is copied to `resume:recovery`, or after a write that first copied a value it couldn't read or copy before (it stays through pending edits until the next write works), `"saving"` while an edit waits for the autosave, and `"ok"` after a read restores the saved resume or a write works (only `"ok"` means the resume on screen is written); when localStorage is missing, blocked or full, edits stay in memory and `getStatus()` reports `"unavailable"` until a write works again; a failed write stays pending for the next flush, and after a failed read nothing is written until a read works, when a saved value found is copied to `resume:recovery` first. The `clearResume` action resets to the empty resume, deletes `resume:recovery` and saves the empty resume to `resume` right away, so a reload opens the empty resume, not the example. Header link URLs must pass `isSafeLinkUrl` (no scheme, or http/https/mailto); check typed links with it before storing them, or the saved resume fails validation on the next load. Components read the store through `components/resume-store-provider.tsx` (`useResumeStore`, `useResumeStoreHydrated`, `useStorageStatus`).

## Zustand stores

- One store per domain (e.g. resume content, editor UI settings), not one global store.
- Put actions inside the store (`addSection`, `moveItem`), not in components. Components call actions; they never build the next state themselves.
- Read with narrow selectors (`useResumeStore((s) => s.basics.name)`), never the whole store. Whole-store reads re-render on every change.
- Persist with the `persist` middleware to localStorage. Always set `name` (the storage key), `version`, and a `migrate` function; bump `version` whenever the persisted shape changes.
- Expose a hydrated flag (set it in `onRehydrateStorage`, or read `persist.hasHydrated()`) so components can wait for stored data before rendering it (see `react-components.md`).
- Never import a store in a Server Component. Stores live in the browser only.

## Validation at boundaries

Anything that did not come from our own code in this session is untrusted.

- Validate with a Zod schema at every boundary: localStorage rehydrate (in persist's `merge`, which runs after `migrate` on every load; `migrate` only runs for older versions, and validating in `storage` would reject old data before it is migrated), imported JSON resume files, and URL params.
- Always use `safeParse` on untrusted data and handle the failure (keep defaults, show an error). Never `JSON.parse(...) as Resume`.
- Exported JSON must round-trip: what we export must pass our own import schema.
- Keep schemas in `lib/` and derive types from them (see `typescript.md`).
