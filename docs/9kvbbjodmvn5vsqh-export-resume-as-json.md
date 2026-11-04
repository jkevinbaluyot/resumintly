---
ticket: 9kvbbjodmvn5vsqh
branch: 9kvbbjodmvn5vsqh-export-resume-as-json
base: main
---

# Export the resume as JSON

## What changed

The builder's Export JSON button now downloads the current resume as `resume-<name>-<YYYY-MM-DD>.json`, or `resume-<YYYY-MM-DD>.json` when the name is empty or has nothing usable left. The file holds the resume itself, including `schemaVersion: 1`, indented for reading. `downloadResume(resume)` is ready for the delete dialog's Export & delete and for reversible imports.

## Why it's built this way

- It follows Export PDF: a pure name helper in `lib/`, and the store read at click time through `useResumeStoreApi`, so edits don't re-render the frame. Reading the store rather than localStorage means edits inside the 500 ms debounce, or with storage blocked, are still exported.
- The file holds the `Resume`, not the persist envelope `{state, version}`, so it can pass `ResumeSchema` directly on import.
- `pdfTitle` isn't reused: it appends `Resume` and keeps characters such as `'`, `&`, `#` and inner dots. The file name keeps only letters, marks and numbers, with dashes between them. Case and unicode letters are kept, as in `pdfTitle`.
- The name is capped at 50 code points, at most 200 bytes, so the file name stays under the 255 byte limit with room for a browser's " (1)".
- The date is local, not `toISOString()`, which gives the wrong day in the evening west of UTC.
- The object URL is revoked 40 s after the click, as browsers may read it some time after the click. The timer doesn't depend on a component staying mounted.

## Key files

- `lib/resume-export.ts`: `resumeFileName`, `resumeJson`, `downloadResume`.
- `components/builder/builder-frame.tsx`: `handleExportJson`.

## Watch out for

- The export doesn't validate. Store actions don't validate either (`updateSettings` can set a bad `sectionOrder`), so a resume failing the schema still downloads, and that file would fail import. This was chosen as the ticket has no error UI and the user keeps their data. Tests cover the example and empty resumes round-tripping.
- A click before the saved resume is read back, just after mount, exports the example resume. The button stays enabled, as the ticket keeps its markup unchanged.
- Invisible characters that count as marks or letters survive in the file name: a variation selector (`❤️`) or U+3164. A name of only those misses the no-name form. Still safe on any OS.
- In `builder-frame.test.ts`, nothing asserts the clicked link's `href` is the blob URL.
- The local-date tests in `lib/resume-export.test.ts` can't tell local from UTC when run in UTC, which CI probably is, so a `toISOString()` regression could pass there.
- Checked in headless Chromium by a real click on the example resume (the file arrived with the right name and contents). Not checked: Firefox, Safari, mobile browsers, or the Downloads prompt.
