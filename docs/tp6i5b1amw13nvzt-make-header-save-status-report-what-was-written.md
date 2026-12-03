---
ticket: tp6i5b1amw13nvzt
branch: tp6i5b1amw13nvzt-make-header-save-status-report-what-was-written
base: main
---

# Make the header save status report what was written

## What changed

The header says "Saved to this browser" only after the resume on screen has been written, or was read back from storage. It shows these other states:

- "Saving…" while an edit waits for the 500 ms autosave.
- "Not saved yet" on a first visit with the example resume.
- "Couldn't open your saved resume. A copy is kept." when a saved value couldn't be restored, or couldn't be read at load, and was copied to `resume:recovery`. When the copy is made at load, the message stays until the next write succeeds. When a later write makes it, the message stays until the write after that. It is a `role="alert"`, so screen readers announce it.
- "Not saved: storage unavailable", as before.
- Nothing, before the store hydrates. This includes the prerendered HTML.

## Why it's built this way

- `createResumeStorage` holds the real state: `StorageStatus` now has "saving", "unsaved" and "recovered" besides "ok" and "unavailable". Only "ok" means written, so the import-backup subscriber in `builder-frame.tsx`, which clears on `getStatus() === "ok"`, kept its meaning.
- "unavailable" and "recovered" stay set while an edit waits, and only a successful write clears them. If they changed to "saving", the `StorageNotice` would flicker off during a retry, and the recovery message would vanish before anything was written.
- `saveStatus(status, hydrated)` returns "pending" until the store hydrates, so the header ignores the server snapshot's "ok". The server snapshot itself is unchanged.
- `StorageNotice` still shows only for "unavailable", which maps one-to-one to the header's "Not saved" variant. That is why the two can't contradict each other.
- The wording comes from the user's answers to the ticket's open questions. Storage isn't probed with a test write on load, as the ticket left that out of scope.

## Key files

- `lib/resume-storage.ts`: the status transitions (`setItem`, `flush`, `getItem`, `keepForRecovery`, `removeItem`).
- `lib/save-status.ts`: maps the storage status and the hydrated flag to the header's `SaveStatus`.
- `components/builder/builder-header.tsx`: one variant per status.

## Watch out for

- `removeItem` sets "ok" before anything is written. This is only right because `clearResume`, its only caller, flushes right after. A new caller would briefly show a false "Saved".
- A recovery copy made by a flush (a copy that failed at load and was retried, or a value whose read failed at load) reports "recovered" after that write, not "ok". So the import-backup subscriber, which waits for "ok", keeps the backup until the next write. That is harmless.
- A stored value with `version: 0` passes `StoredValueSchema`, so persist migrates it and autosaves straight after load. When that value fails validation, the recovery message clears about 500 ms later with no edit. No version 0 ever shipped.
- `rehydrate()` runs once, at load. A second rehydrate would replace "recovered".
- On a client-only mount with blocked storage, `StorageNotice` can appear a moment before the header, which shows nothing until hydration. This is no contradiction, since the header claims nothing yet.
- No UI reads `resume:recovery` yet.
