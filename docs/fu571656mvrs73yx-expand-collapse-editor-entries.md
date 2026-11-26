---
ticket: fu571656mvrs73yx
branch: fu571656mvrs73yx-expand-collapse-editor-entries
base: main
---

# Expand and collapse editor entries

## What changed

The Experience card in `/builder` now opens and closes its entries. A row's chevron opens that entry's form and moves focus to its Company field. The form's chevron closes it and moves focus back to that row's chevron. Only one entry per section is open at a time, and every entry starts closed: the fixture no longer opens Northwind Labs.

## Why it's built this way

- `BuilderExperienceEditor` follows `builder-summary-editor.tsx`: it is a client wrapper that feeds the presentational card. The open entry is UI state only (`useState`), never the store.
- Its rows come from `experienceRows(exampleResume.experience.items)`, the same items the open form reads, so every row has an entry behind it. Store wiring belongs to "Edit experience entries".
- `EntryList` owns the focus moves, because it draws both the rows and the open form. Opening or closing an entry removes the chevron that was clicked, so focus would fall to the page. A layout effect runs when the open row changes, after the first render, and moves focus before the change is painted:
  - into the open form's first text field, or its first control if it has no text field;
  - to the collapsed row's chevron, held by a ref keyed on the row id, when no other row opened in its place.
- No DOM position lookups and no wrapper element: the Education card gets the same focus moves once its chevron is wired.
- Education still uses `noop`, because no education entry form exists yet. A user decision kept it out of this branch.

## Key files

- `components/editor/editor-entry-list.tsx`: the focus moves when the open row changes.
- `components/editor/editor-entry-list.test.ts`: focus tests for the list on its own: opening, switching, collapsing (first, middle and last row), a form with no text field, no focus on the first render or on an unchanged open row.
- `components/builder/builder-experience-editor.tsx`: the open-entry state.
- `components/builder/builder-experience-editor.test.ts`: the same moves in the real Experience form, one open entry per section, `aria-expanded`, and markup equal to the standalone card's (so no wrapper box).

## Watch out for

- **Education:** whoever adds the education form must wire the Education card's `expandedId` and `onExpand` the same way. `EntryList` already moves focus. Today its chevron does nothing.
- **Any change of the open row moves focus**, not only a chevron click. That suits "add an entry and open it". A future change that sets `expandedId` without a user action would steal focus.
- **Removing the open entry:** its row is gone, so collapsing returns focus nowhere. The remove ticket must pick a focus target.
- **Focus asserts:** use `assert.ok(a === b)`, not `assert.equal`, for DOM nodes. A failing `assert.equal` prints a diff of both nodes that goes over the test memory cap and kills the run.
- **No keyboard test:** the chevrons are native buttons, so Enter and Space fire the same click handler. jsdom doesn't turn key presses into clicks, so a keyboard test there would only re-test `click()`.
- **Typecheck in a fresh worktree:** run `npx next typegen` before `npx tsc --noEmit`, or `LayoutProps` is missing.
