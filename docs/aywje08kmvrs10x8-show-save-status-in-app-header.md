---
ticket: aywje08kmvrs10x8
branch: aywje08kmvrs10x8-show-save-status-in-app-header
base: main
---

# Show the save status in the app header

## What changed

The builder header's save status now follows the store's storage status instead of the fixture. It says "Saved to this browser" while storage works and "Not saved: storage unavailable" once a read or write fails, at the same moment `StorageNotice` appears. It goes back to "Saved" if a later write succeeds.

## Why it's built this way

- `BuilderFrame` passes the header a live value alongside the fixture's, as it does for the toolbar's page count. `BuilderHeader` stays presentational and unchanged.
- The mapping is a pure helper in `lib/`, so the header's two variants don't depend on the storage layer's status names.
- The status isn't gated on store hydration. `StorageNotice` isn't either, and the prerendered header must keep saying "Saved to this browser". `useStorageStatus` returns "ok" on the server, so hydration matches, and blocked storage switches the header straight after.

## Key files

- `lib/save-status.ts`: maps `StorageStatus` to the header's `SaveStatus`.
- `components/builder/builder-frame.tsx`: passes the live status to the header.

## Watch out for

- "ok" means "no failure yet", not "written". The header says "Saved" during the 500 ms autosave debounce, before anything is written, and until the first failed write when only writes fail. There's no "saving" state.
- To make storage throw in a component test, mock `window.Storage.prototype.setItem`. `createResumeStorage` doesn't probe on mount, so the mock isn't hit until the autosave.
- The manual check from the ticket's test plan was run in headless Chromium, not DevTools: an init script made storage throw, and the Delete button made the write, as the editor isn't built yet.
- A failed autosave stays pending, so the next flush retries it. After a failed read, nothing is written until a read works, and a saved value then found goes to `resume:recovery`, which no UI reads yet. If reads keep failing, the resume is never saved and the header stays on "Not saved".
