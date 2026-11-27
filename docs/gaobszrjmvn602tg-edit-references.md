---
ticket: gaobszrjmvn602tg
branch: gaobszrjmvn602tg-edit-references
base: fygc7w82mvrs7294-build-reference-entry-form-ui-dummy-data
---

# Edit references

## What changed

The References card in `/builder` now reads and writes the store. "Add reference" adds an empty entry and opens its form, with focus in Name. The form's fields update the entry, and its × removes it. The segmented control sets `references.mode` (`"full"` / `"onRequest"`). In `"onRequest"` the preview shows only "References available upon request.", and the entries stay in the store. Switching back shows them unchanged.

## Why it's built this way

- `BuilderReferencesEditor` follows `builder-summary-editor.tsx` and `builder-header-editor.tsx`. It uses narrow selectors, renders nothing until the store is hydrated, and changes data only through store actions.
- Its open-entry state copies `builder-education-editor.tsx`, including the field patch typed as `Partial<Omit<ReferenceItem, "id">>`. It is UI state only (`useState`), and `EntryList` moves focus when the open row changes.
- The store already had `addItem`, `updateItem`, `removeItem` and `setReferencesMode`, and the preview already handled `"onRequest"`. So no store or preview code changed, and `components/editor/` is untouched.
- Removing the open entry leaves no chevron to return focus to. `EntryList` already falls back to its own add button, so the container only removes the entry and clears the open id, as `builder-education-editor.tsx` does.
- The frame keys the editor on the store's `replacements`, as it does Education. Replacing the whole resume (import, its undo, Start blank, delete) remounts it with every entry collapsed, even when the new resume reuses the open entry's id.
- Switching to "Available upon request" keeps the open entry's id, so its form reopens when the user switches back.
- This branch is stacked on the reference entry form branch, because that form wasn't merged yet.

## Key files

- `components/builder/builder-references-editor.tsx`: the store wiring and open-entry state for References.
- `components/builder/builder-frame.test.ts`: the References tests: mode switch and round trip, add, edit, remove, collapse on import, and markup equal to the standalone card and form.

## Watch out for

- **Blank entries:** clicking Add, then collapsing without typing, leaves a blank reference in the store, and it is autosaved. The preview hides it, but repeated clicks pile them up.
- **Still noop:** the section's show/hide toggle (`onToggleVisible`) and the up/down buttons (`onMove`). Reordering belongs to "Reorder references".
- **Fresh worktree:** run `npx next typegen` before `npx tsc --noEmit`.
