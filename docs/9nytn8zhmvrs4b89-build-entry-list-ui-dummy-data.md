---
ticket: 9nytn8zhmvrs4b89
branch: 9nytn8zhmvrs4b89-build-entry-list-ui-dummy-data
base: main
---

# Build the entry list UI with dummy data

## What changed

The builder's Editor pane now shows an Education card ("1 entry") and an Experience card ("4 entries") after the Summary card, from fixtures. Each card has a movable title row and a list of collapsed entry rows, then a dashed "Add education" or "Add experience" button. Each entry row has a decorative drag handle, its text, the dates on the right, up/down buttons and an expand chevron. An `expandedId` prop swaps one row for an `expandedSlot` (the form, from the form design tickets). All handlers on `/builder` are no-ops.

## Why it's built this way

- It follows the Header and Summary cards: presentational cards that take data and event props, with types and fixtures in `lib/editor-fixture.ts`. No store import, and `noop` lives only in `builder-frame.tsx`.
- The rows use a new `EntryListRow`, not `ListRow`, although the ticket said to reuse `ListRow`. A link row is an input with a remove button; an entry row is text with an expand chevron. A header-card test also asserts `ListRow`'s exact markup. `MoveButtons` and `AddButton` are reused.
- `EntryRow` has a `name` field beyond the Data contract's `{ id, primary, secondary }`. The buttons are named from it ("Expand Brightline Studio", "Move Brightline Studio up"): the school for education, the company for experience. An empty name becomes "untitled entry".
- Rows come from `exampleResume` through `educationRows` and `experienceRows`, so the fixtures match the preview. `entryCount` writes "1 entry" or "N entries".
- Events take the row id (`onExpand(id)`, `onMove(id, direction)`), as positions change when rows move.
- The design shows the Northwind entry expanded; the ticket asks for every row collapsed, so they all are.

## Key files

- `components/editor/editor-entry-row.tsx`: the collapsed row (`EntryListRow`); References will reuse it.
- `components/editor/editor-entry-list.tsx`: the rows, the `expandedId` slot and the add button.
- `components/editor/editor-education-card.tsx`, `components/editor/editor-experience-card.tsx`: the two cards.
- `lib/editor-fixture.ts`: `EntryRow`, `EntryListEvents`, `EntrySectionData`, `EntrySectionEditorProps`, `entryCount`, `educationRows`, `experienceRows`, `entryListFixtures` (one row, four rows, long name, empty).

## Watch out for

- `experienceRows` names a row by company only. An entry with a blank company but a title gets buttons named "untitled entry", and several such rows share names. The Edit experience entries ticket should fall back to the title.
- If `expandedId` matches a row but no `expandedSlot` is passed, the row renders as an empty `<li>`. The Expand and collapse ticket should pass the slot whenever it sets the id, or render the collapsed row without one.
- The chevron has `aria-expanded="false"` hard-coded; the expanded form must carry the "collapse" control and state.
- The Education and Experience cards differ only in title, icon and add label. Fold them into one card if References turns out to be a third copy.
- Truncation is tested by class names only (jsdom has no layout). The long-name and empty variants aren't on any route; check them by eye with a temporary route.
- Known differences from the design: the row text uses `text-foreground`, a little brighter than the design; the "+" of the add button is the `Plus` icon, so its text reads "Add education".
