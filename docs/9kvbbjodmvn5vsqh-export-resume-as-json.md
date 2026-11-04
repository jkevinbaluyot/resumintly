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
- `pdfTitle` isn't reused: it appends `Resume` and keeps characters such as `'`, `&`, `#` and inner dots. The file name keeps only letters, marks and numbers, with dashes between them, plus ZWNJ and ZWJ between letters, as they are part of the spelling in scripts such as Persian and Sinhala. A word can't start with a mark. Case and unicode letters are kept, as in `pdfTitle`.
- The name is capped at 50 code points, at most 200 bytes, so the file name stays under the 255 byte limit with room for a browser's " (1)". It is cut between whole graphemes, so a letter keeps its marks.
- A click before the saved resume is read back does nothing, as the store still holds the example resume. The guard is in the handler, as the ticket keeps the button's markup unchanged.
- The date is local, not `toISOString()`, which gives the wrong day in the evening west of UTC.
- The object URL is revoked 40 s after the click, as browsers may read it some time after the click. The timer doesn't depend on a component staying mounted.

## Key files

- `lib/resume-export.ts`: `resumeFileName`, `resumeJson`, `downloadResume`.
- `components/builder/builder-frame.tsx`: `handleExportJson`.

## Watch out for

- The export doesn't validate. Store actions don't validate either (`updateSettings` can set a bad `sectionOrder`), so a resume failing the schema still downloads, and that file would fail import. No UI calls those actions yet, so editor tickets must keep what they store valid. This was chosen as the ticket has no error UI and the user keeps their data. Tests cover the example and empty resumes round-tripping.
- The button stays enabled while the saved resume is read back, so a click in that moment is ignored with no message.
- Invisible characters that count as letters or marks survive inside a word: U+3164, a variation selector after a letter, or a joiner in a Latin name. A name of only U+3164 misses the no-name form. Still safe on any OS.
- `lib/resume-export.test.ts` sets `TZ` to Los Angeles, so the local-date tests can fail on a UTC regression even on a UTC machine.
- Checked in headless Chromium by a real click on the example resume (the file arrived with the right name and contents). Not checked: Firefox, Safari, mobile browsers, or the Downloads prompt.
