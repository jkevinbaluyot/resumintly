---
ticket: aywje08kmvrs10x8
branch: aywje08kmvrs10x8-show-save-status-in-app-header
base: main
---

# Show the save status in the app header

## What changed

The builder header's save status now follows the store's storage status instead of the fixture. It says "Saved to this browser" while storage works and "Not saved: storage unavailable" once a read or write fails, at the same moment `StorageNotice` appears. It goes back to "Saved" if a later write succeeds.

## Why it's built this way

- `BuilderFrame` overrides one fixture field with a live value, as it does for the toolbar's page count. `BuilderHeader` stays presentational and unchanged.
- The mapping is a pure helper in `lib/`, so the header's two variants don't depend on the storage layer's status names.
- The status isn't gated on store hydration. `StorageNotice` isn't either, and the prerendered header must keep saying "Saved to this browser". `useStorageStatus` returns "ok" on the server, so hydration matches, and blocked storage switches the header straight after.

## Key files

- `lib/save-status.ts`: maps `StorageStatus` to the header's `SaveStatus`.
- `components/builder/builder-frame.tsx`: passes the live status to the header.

## Watch out for

- "ok" means "no failure yet", not "written". The header says "Saved" during the 500 ms autosave debounce, before anything is written, and until the first failed write when only writes fail. There's no "saving" state.
- `saveStatus` in `builderFrameFixture` is no longer read by the frame, and `builderFrameUnavailableFixture` has no references. Both can go when the fixture is retired.
- To make storage throw in a component test, mock `window.Storage.prototype.setItem`. `createResumeStorage` doesn't probe on mount, so the mock isn't hit until the autosave.
- Frame tests cover the switch to unavailable only. Recovery and storage blocked at load have no header-level test. The manual check from the ticket's test plan (blocking storage in DevTools) wasn't run.
