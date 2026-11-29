---
ticket: v8x6xqcrmvn61lr7
branch: v8x6xqcrmvn61lr7-reorder-references
base: main
---

# Reorder references

## What changed

Reference entries can be reordered by dragging their grip (mouse, touch, or keyboard with Space and the arrow keys) and with the up/down buttons on each row and on the open entry's title row. Every move goes to the store's existing `moveItem("references", from, to)`, so the preview and the autosave follow. Drags are announced by `SortableList`; button moves go through `useBuilderMoveButtons`, as in Experience, Education and the header links, which also reads them out in an sr-only status. The expanded entry can be dragged too, by the grip on its title row.

## Why it's built this way

- The pattern comes from the Experience card: the editor card takes an optional `sortable` prop (`SortableItems`, from main) and the builder passes in `SortableList`. The editor folder isn't allowed to import dnd-kit (`.claude/rules/editor-components.md`).
- `EntryList` is shared with Education and Experience, which main already made sortable. Its open-entry grip change applies to all three cards: the expanded entry drags by its title-row grip. This reverses main's choice to give the open entry no drag handle. Its grip is now a focusable button in all three cards.
- The expanded entry is drawn from an opaque slot, so its title-row grip gets the binding through the `EntryTitleRowSortable` context. Its `<li>` is drawn by `OpenEntry`, a component of its own, so its merged ref stays stable. The React Compiler lint rules rejected every way of caching that ref inside `EntryList`.
- `DragHandle` (from main) holds the grip and handle markup for the link row, the entry row and the title row.

## Key files

- `components/builder/builder-references-editor.tsx`: wiring, `useBuilderMoveButtons`, the end-of-list disabled buttons on the open form
- `components/editor/editor-entry-list.tsx`: the sortable or plain list
- `components/editor/editor-open-entry.tsx`, `components/editor/editor-entry-title-row.tsx`: making the expanded entry draggable

## Watch out for

- In "Available upon request" mode the card renders no rows (by design), so there is nothing to reorder there. The ticket's "reordering works in either mode" is read as "the order survives the mode switch", and a test checks exactly that.
- The open form's up button is disabled on the first reference and its down button on the last, as in Experience. `ReferenceEntryForm` forwards `moveUpDisabled`/`moveDownDisabled` to `EntryTitleRow`.
- If the same button move happens twice in a row, the status text doesn't change, so a screen reader may not read it again. The header links have the same limit.
