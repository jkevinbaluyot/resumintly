---
ticket: 1gfntef4mvn61imv
branch: 1gfntef4mvn61imv-reorder-entries-within-section
base: main
---

# Reorder entries within a section

## What changed

Education and experience entries can be reordered within their own section with the same four inputs header links have: mouse drag, touch drag, Space plus the arrow keys, and the up/down buttons on each collapsed row. In the sortable list, up is disabled on the first row and down on the last. The open entry also moves with its form's title-row buttons. Every move goes through the store's existing `moveItem(section, from, to)`, which moves the whole item, so bullets stay with their entry and the preview and saved resume follow. Moves are announced in a live region ("Moved education entry 2 to position 1 of 2.").

## Why it's built this way

- This follows the header-links pattern. `components/editor/` can't import dnd-kit, so `EntryList` and `EntryRow`, along with the Education and Experience cards, take an optional `sortable: SortableItems` prop (`{ List, onMove }`, renamed from `SortableLinks`). The builder editors inject `SortableList`. Without the prop, the markup is as before, so the References card is unchanged.
- The grip/drag button that `ListRow` had is now the shared `DragHandle` (`components/editor/editor-drag-handle.tsx`), which `EntryRow` uses too.
- The id-to-index logic, the end guard and the announcement for up/down buttons live in one hook, `useBuilderMoveButtons(itemName, ids, move)`. The header, education and experience editors all use it.
- Each editor keeps a module-level `SortableList` wrapper that sets `itemName`, so `List` stays a stable component across renders.
- The open (expanded) entry takes the sortable node and style but has no drag handle. It moves only by its title-row buttons. The user approved this choice.

## Key files

- `components/builder/use-builder-move-buttons.tsx`: up/down move plus announcement, reusable by later Reordering tickets.
- `components/builder/builder-education-editor.tsx`, `components/builder/builder-experience-editor.tsx`: the wiring.
- `components/editor/editor-entry-list.tsx`: renders the rows through `sortable.List` or the plain `<ul>`.
- `components/editor/editor-drag-handle.tsx`: the shared grip.
- `lib/editor-fixture.ts`: `SortableItems`.

## Watch out for

- In `builder-frame.test.ts`, a keyboard pickup after typing needs the autosave timer flushed first (`AUTOSAVE_DELAY_MS`). dnd-kit attaches its keydown listener with a no-delay `setTimeout`, and node:test's mock timers don't fire one while another timer is pending. Real browsers aren't affected.
- The open form's own up/down buttons aren't disabled at the ends. Pressing one there does nothing.
- During another row's drag, a tall open entry gets the transform too. This hasn't been checked in a real browser.
- The page now has several dnd-kit live regions (header, education, experience). In tests, don't query the first one.
- Bullet reordering is still a no-op (`onMoveBullet`), left to its own ticket.
