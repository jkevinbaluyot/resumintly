---
ticket: uy1w4o7jmvn61k1a
branch: uy1w4o7jmvn61k1a-reorder-skill-categories
base: 1gfntef4mvn61imv-reorder-entries-within-section
---

# Reorder skill categories

## What changed

Skill categories can be reordered with the same inputs as entries and header links: mouse drag, touch drag, Space plus the arrow keys on the drag handle, and each category's up/down buttons. Up is disabled on the first category and down on the last, in both the plain and the sortable list. Every move goes through the store's existing `moveItem("skills", from, to)`, so the preview and the saved resume follow. Up/down moves are announced in a live region ("Moved category 1 to position 2 of 3."), and drags are announced by dnd-kit.

## Why it's built this way

- This is stacked on the reorder-entries branch and reuses its pieces rather than adding new ones: the `sortable: SortableItems` prop on the card, `DragHandle`, `useBuilderMoveButtons`, and a module-level `SortableList` wrapper with `itemName="category"`.
- One `moveCategory` function feeds both the up/down hook and `sortable.onMove`.
- `SkillCategoryBlock` draws its own `<li>` and doesn't use `ListRow`, so it takes the row binding itself: the node and style go on the `<li>`, and the handle props go on the grip only. The chips inside will get their own sortable list in a later ticket.
- Without the `sortable` prop, the card's markup is unchanged and the grip stays a decorative icon.

## Key files

- `components/builder/builder-skills-editor.tsx`: the wiring.
- `components/editor/editor-skills-card.tsx`: renders the categories through `sortable.List` or a plain `<ul>`.
- `components/editor/editor-skill-category.tsx`: the category block and its drag handle.

## Watch out for

- After "Add category", the new label is found through the `<ul>` that sits beside the "Add category" button (`:scope > ul`). If `SortableList` ever wraps its `<ul>` in another element, that focus quietly breaks. Only a card test with a fake list covers it.
- The grip has two code paths. In the sortable list, `DragHandle` sits in a `mt-2.5` wrapper div because it takes no className. The plain list keeps the bare `GripVertical`.
- There's no test for adding or removing a category after a move, and none for a single category.
- Skill chips can't be reordered yet: their grip is decorative and they have no move handler. The section's show/hide and move are still no-ops.
- Mouse and touch drag are only checked through dnd-kit's sensors; jsdom tests cover only the keyboard.
