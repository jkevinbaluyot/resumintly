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
- Its open-entry state copies `builder-experience-editor.tsx`. It is UI state only (`useState`), and `EntryList` moves focus when the open row changes.
- The store already had `addItem`, `updateItem`, `removeItem` and `setReferencesMode`, and the preview already handled `"onRequest"`. So no store or preview code changed, and `components/editor/` is untouched.
- Removing the open entry deletes the row whose chevron would get focus back. The container commits the removal with `flushSync`, then focuses "Add reference". The card takes no ref, so the button is found by its text.
- Switching to "Available upon request" keeps the open entry's id, so its form reopens when the user switches back.
- This branch is stacked on the reference entry form branch, because that form wasn't merged yet.

## Key files

- `components/builder/builder-references-editor.tsx`: the store wiring and open-entry state for References.
- `components/builder/builder-frame.test.ts`: the References tests: mode switch and round trip, add, edit, remove, and markup equal to the standalone card and form.

## Watch out for

- **Focus after remove:** `focusAddButton` searches every button in the document for the text "Add reference". If that label changes or appears twice, focus goes wrong or is lost. A cleaner fix is for `EntryList` to focus its own add button when the open row disappears. That would serve every section, but it changes an editor component.
- **Blank entries:** clicking Add, then collapsing without typing, leaves a blank reference in the store, and it is autosaved. The preview hides it, but repeated clicks pile them up.
- **Stale open entry:** the open id isn't cleared when the resume is replaced (import, Start blank). A stale id matches no row, so nothing shows.
- **Still noop:** the section's show/hide toggle (`onToggleVisible`) and the up/down buttons (`onMove`). Reordering belongs to "Reorder references".
- **Fresh worktree:** run `npx next typegen` before `npx tsc --noEmit`.
