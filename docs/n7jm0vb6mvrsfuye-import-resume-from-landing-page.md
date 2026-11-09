---
ticket: n7jm0vb6mvrsfuye
branch: n7jm0vb6mvrsfuye-import-resume-from-landing-page
base: main
---

# Import a resume from the landing page

## What changed

The hero's Import JSON button now opens a file picker. A valid resume file is stashed in sessionStorage (`resume:import`) and the page goes to `/builder`. Once the builder has read back the saved resume, it takes the stashed one: with none saved it is opened straight away, otherwise it waits in the existing import dialog (Replace / Export & import / Cancel, with backup and Undo). An invalid file, or a browser that won't let the page store it, shows the friendly error on `/` under the buttons, and nothing is saved or navigated.

## Why it's built this way

- The hand-off follows `lib/deleted-notice.ts`: a take-once sessionStorage value behind try/catch, with the Storage injectable for tests. No query string or cookie (`nextjs.md`). `takeImport` removes the value before parsing and checks it again with `ResumeSchema.safeParse`, so a bad or tampered value is dropped, not imported on every visit.
- If `stashImport` fails, the page stays on `/` with an error rather than going to a builder that would never get the file.
- With no saved resume there is nothing to lose, so the dialog, backup and Undo toast are skipped (agreed when the plan was approved). This uses `hasSavedResume()` on the resume storage, which also counts a saved value that exists but couldn't be read, so an unreadable resume still gets the dialog.
- The builder applies the hand-off only after `hydrated`, because rehydration would overwrite a resume set earlier. The dialog state is set in a `queueMicrotask` to satisfy the `react-hooks/set-state-in-effect` lint.
- Both pages pick files through `useResumeFilePicker`, which acts only on the latest file chosen and drops a read that ends after unmount. Without that, a read finishing after the user left `/` would stash a resume that opens on a later, unrelated `/builder` visit.
- `LandingImport` wraps `LandingImportButton` and owns the hidden input and the `role="alert"` error, so the hero only swaps one component. The button row gained `sm:flex-wrap sm:justify-center` so that the error (`sm:basis-full`) sits under the buttons rather than beside them.

## Key files

- `lib/resume-handoff.ts`: `stashImport`, `takeImport`, `RESUME_IMPORT_KEY`. `getSessionStorage` is shared from `lib/resume-storage.ts`.
- `components/use-resume-file-picker.tsx`: the hidden input, `readResumeFile`, latest-read and unmount guard.
- `components/landing/landing-import.tsx`: stash and navigate, error.
- `components/builder/builder-frame.tsx`: the effect that takes the hand-off after hydration.
- `lib/resume-storage.ts`: `hasSavedResume`.

## Watch out for

- The comment on the hand-off effect in `builder-frame.tsx` says the microtask is for StrictMode. The real reason is the set-state-in-effect lint: StrictMode's double run happens before `hydrated` is true, so it never reaches the take.
- `landing-import.test.ts` swaps `globalThis.sessionStorage` without a `finally`, so a failing assertion leaks the fake storage into later tests.
- The "Export & import" path and an import arriving before hydration are only covered indirectly.
