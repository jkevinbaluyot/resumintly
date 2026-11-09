---
ticket: 4hw9djc8mvn5wi8q
branch: 4hw9djc8mvn5wi8q-edit-header-fields
base: main
---

# Edit the header fields

## What changed

The Header editor card's Full name, Email, Contact number and Location fields now read from and write to the resume store. Typing updates the preview and is autosaved; after a reload the fields show the saved values. Until the saved resume is read back from localStorage, the Editor pane shows a "Loading resume editor" status in place of the card.

## Why it's built this way

- `BuilderHeaderEditor` is a small client container in `components/builder/`, following `builder-preview.tsx`: narrow store selectors, gated on `useResumeStoreHydrated()`. The presentational `HeaderEditorCard` is unchanged and still has no store import.
- It reuses the existing `updateHeader(patch)` action; `onFieldChange(field, value)` maps straight to `updateHeader({ [field]: value })`. `HeaderEditorField` excludes `links`, so links can't go through this path.
- The card is gated on hydration because the store starts as the example resume and rehydrates in an effect: an edit typed before that would be overwritten.
- Tests live in `builder-frame.test.ts`, which exercises the card as the user sees it inside the builder.

## Key files

- `components/builder/builder-header-editor.tsx`: the container; the link handlers are the seam for the links ticket.
- `components/builder/builder-frame.tsx`: renders `<BuilderHeaderEditor />` in the Editor pane.
- `components/builder/builder-frame.test.ts`: field, preview/autosave, reload and pre-hydration tests.

## Watch out for

- Link handlers in `BuilderHeaderEditor` are still no-ops: link inputs show store values but typing does nothing until "Edit the header links".
- Containers that read the store must not go in `components/editor/`: `editor-header-card.test.ts` fails on any store import there.
- A new builder component must be added to the component load list in `builder-frame.test.ts`, or its `@/components/...` import won't resolve in the test.
- The pre-hydration placeholder has no size or visible cue, so the prerendered Editor pane is empty until JavaScript runs.
- `lib/editor-fixture.ts` is now used only by the card's own tests; its doc comment still says the card isn't wired yet.
