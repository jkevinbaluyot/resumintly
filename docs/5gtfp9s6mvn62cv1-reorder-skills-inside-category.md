---
ticket: 5gtfp9s6mvn62cv1
branch: 5gtfp9s6mvn62cv1-reorder-skills-inside-category
base: main
---

# Reorder skills inside a category

## What changed

Skills within one category can be reordered by mouse drag, touch drag, or Space plus the arrow keys on the chip's grip ("Drag TypeScript in Languages"). Every move goes through a new store action, `moveSkill(categoryId, from, to)`, so the preview line and the saved resume follow. A skill can't be moved to another category: dropping it over another category snaps it to the nearest place in its own. Chips have no up/down buttons.

## Why it's built this way

- It follows the experience-bullets reorder: a store action, an optional `sortableSkills: { List, onMove(categoryId, from, to) }` prop on the skills card, and a module-level `SortableSkillList` in the builder. The card binds `onMove` to each category.
- Each category's chips get their own `SortableList`, so their own `DndContext`. The category's drag listeners sit only on its grip, so a chip drag can't move the category.
- The chip list uses `SortableList`'s `dropIndicator` mode, as the bullets do: the chips stay in place and the chip a drag is over draws an upright line on the drop side. Chips differ in width and wrap, and `rectSortingStrategy` scales each chip to its neighbour's width and overlaps chips of uneven widths, so the "make room" mode doesn't fit them.
- `SortableList` gained an opt-in `children` prop, rendered after the rows inside the `<ul>`, which keeps the "+ Add" chip inside the same `<ul>`.
- The chip uses `DragHandle` with a new `gripClassName` option to keep its smaller `size-3` grip, instead of a copy of the handle button. Every `DragHandle` button now has a 24px `::after` touch target around its grip.
- Without `sortableSkills`, the chips render exactly as before, with a decorative grip.

## Key files

- `components/builder/builder-skills-editor.tsx`: the wiring (`SortableSkillList`, `moveSkill`).
- `components/editor/editor-skill-category.tsx`: renders the chips through `sortableSkills.List` or a plain `<ul>`.
- `components/editor/editor-skill-chip.tsx`: the chip and its drag handle.
- `components/builder/builder-sortable-list.tsx`: the `children` option.

## Watch out for

- While dragged, a chip gets the drop-line mode's opaque `--color-surface` background, which hides its tint.
- After "+ Add", focus finds the new chip with `:scope > ul input` on the block's inner div. That relies on dnd-kit putting its live region under `document.body` rather than wrapping the `<ul>`. Only the card test, with a fake list, covers that focus.
- Each category adds one more dnd-kit live region. In tests, query all `[id^="DndLiveRegion"]`, and find category handles by name, since chips have "Drag " handles too.
- `builder-frame.test.ts` has a `keyboardDrag(handle, ...keys)` helper. Three older copies of the pickup code remain.
- Drag was checked in jsdom only (stubbed rects), not in a real browser or on touch devices.
