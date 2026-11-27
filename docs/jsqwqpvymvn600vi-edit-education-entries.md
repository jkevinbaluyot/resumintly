---
ticket: jsqwqpvymvn600vi
branch: jsqwqpvymvn600vi-edit-education-entries
base: main
---

# Edit education entries

## What changed

The Education card in `/builder` now reads and writes the store's `education.items`. "Add education" appends a blank entry and opens it with focus in School. Editing School, Degree, Location or Dates updates the store, so the preview, the collapsed row and the autosave follow. The form's × removes the entry at once, with no confirmation, and moves focus to "Add education". The row count ("1 entry") follows the data.

## Why it's built this way

- `BuilderEducationEditor` combines the open-entry `useState` from `builder-experience-editor.tsx` with the store wiring from `builder-summary-editor.tsx` (narrow selectors, `null` until hydrated). It mirrors the References container built in parallel, so the two sections behave the same.
- The store already had `addItem`, `updateItem` and `removeItem` for education, so the store needed no change. `addItem` returns the new id, which becomes the open entry. `EntryList` then moves focus into School.
- Removing the open entry deletes its row, so it has no chevron to return focus to. `EntryList` then focuses its own add button (`AddButton` takes a `ref`), so every entry section gets this, and focus never lands on another card's button with the same label.
- × removes the entry at once, with no confirmation and no undo. This was a deliberate choice: an entry has only four short fields.
- The store counts whole-resume swaps in `replacements` (`replaceResume`, `startBlank`, `clearResume`; not saved). The frame keys `BuilderEducationEditor` on it, so an import, its undo, "Start blank" or a delete remounts the card collapsed. Without the key, an imported resume that reused the open entry's id (re-importing your own export does) kept the form open on the new data.
- The Dates hint was already wired by the shared `DatesField`. This branch only adds a builder-level test for it.

## Key files

- `components/builder/builder-education-editor.tsx`: the container. Its `noop` handlers are the seams for reordering and section visibility.
- `components/editor/editor-entry-list.tsx`: focus moves to the add button when the open row is removed.
- `lib/resume-store.ts`: the `replacements` counter.
- `components/builder/builder-frame.test.ts`: the add, edit, autosave, remove, import-collapse, Dates hint and same-markup tests, with helpers (`educationCard`, `educationButton`, `educationInput`) scoped to the Education card, because the Header card has its own Location input.

## Watch out for

- Other entry editors wired later (Experience, References) should be keyed on `replacements` in the frame too, or an import can leave their forms open.
- A new blank entry doesn't show in the preview (`visibleEducation` hides blank entries), and it is kept when collapsed. Two blank entries are both named "untitled entry".
- `onMove`, `onMoveSection` and `onToggleVisible` are still no-ops (the reorder and visibility tickets).
- `educationEditorFixture` is no longer used by `/builder`, but editor-card tests still use it.
