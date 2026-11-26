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
- The open form shows the entry from `exampleResume.experience.items` with the matching id. The rows come from `experienceEditorFixture`. Store wiring belongs to "Edit experience entries".
- Opening or closing an entry removes the chevron that was clicked, so focus would fall to the page. Each handler records where focus should go in a ref. A layout effect keyed on `expandedId` then moves focus before the change is painted, so focus never rests on the page. The effect sets no state, which `react-hooks/set-state-in-effect` requires.
- The cards expose no ref, so a `<div className="contents">` wrapper gives the effect a DOM handle. It leaves the row and form markup unchanged, and `display: contents` keeps the Editor pane's flex gap.
- Education still uses `noop`, because no education entry form exists yet. A user decision kept it out of this branch.

## Key files

- `components/builder/builder-experience-editor.tsx`: the open-entry state and the focus moves.
- `components/builder/builder-experience-editor.test.ts`: tests for focus, one open entry per section, `aria-expanded`, and collapsed markup equal to the standalone card's.

## Watch out for

- **Education:** whoever adds the education form must also wire the Education card to the same expand and collapse state. Today its chevron does nothing.
- **Finding the entry:** the effect finds the entry's `<li>` by its row's position among the children of the card's first `<ul>` (the entry list). It reads the same `rows` it passes to the card, so when the card moves to store rows, change that one `rows` value and both stay in step. A card that adds a `<ul>` before the entry list would break this lookup.
- **Rows with no entry:** `handleExpand` ignores a row id with no matching item in `exampleResume`, so the chevron does nothing rather than leave a stale pending focus. Once rows come from the store, read the item from the store too.
- **Focus asserts:** use `assert.ok(a === b)`, not `assert.equal`, for DOM nodes. A failing `assert.equal` prints a diff of both nodes that goes over the test memory cap and kills the run.
- **No keyboard test:** the chevrons are native buttons, so Enter and Space fire the same click handler. jsdom doesn't turn key presses into clicks, so a keyboard test there would only re-test `click()`.
- **Typecheck in a fresh worktree:** run `npx next typegen` before `npx tsc --noEmit`, or `LayoutProps` is missing.
