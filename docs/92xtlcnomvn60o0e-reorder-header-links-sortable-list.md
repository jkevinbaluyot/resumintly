---
ticket: 92xtlcnomvn60o0e
branch: 92xtlcnomvn60o0e-reorder-header-links-sortable-list
base: main
---

# Reorder header links with a sortable list

## What changed

Header links can be reordered four ways: dragging the grip with a mouse, dragging it with a finger, picking it up with Space and moving it with the arrow keys (Escape cancels), and the up/down buttons. Up is disabled on the first link and down on the last. When a move disables the focused button, focus moves to the row's other move button. Every reorder goes through the store's `moveLink(from, to)`, so the editor, the preview and the saved resume all follow. A live region announces the pickup, each move and the drop ("Moved link 2 to position 1 of 3.").

## Why it's built this way

- `components/editor/` may not import dnd-kit (editor-components rule). The header card stays presentational and takes an optional `sortableLinks: { List, onMove }` prop. `BuilderHeaderEditor` injects the dnd-kit `SortableList`. Without the prop, the card renders its plain `<ul>` with the same markup as before.
- `SortableList` (`SortableListProps { ids, onMove, renderItem, listClassName }`) draws its own `<ul>` inside the `DndContext`. dnd-kit renders its live region and instruction text as siblings of its children, and inside the card's `<ul>` they made the list invalid HTML.
- `ListRow` takes an optional flat `SortableRowBinding { setNode, style, handleProps, setHandleNode }`. With a binding, the grip svg is wrapped in a `<button>` ("Drag link N", `touch-none`, focus ring) that looks the same. Without one, the row's markup is byte-identical, so experience bullets and skill categories are unchanged. A nested `handle: { ref, props }` shape failed the React Compiler `react-hooks/refs` lint.
- Sensors are Mouse + Touch + Keyboard, not Pointer, so touch can't activate twice. There is no activation constraint, because the handle is `touch-none` and a dedicated grip.
- The announcement text is a pure helper, `lib/sortable-announcements.ts`. `SortableList` takes `itemName` (default "item"), and the header editor passes "link" through a small `SortableLinkList` wrapper, so `SortableListProps` stays generic for later lists.
- dnd-kit is pinned exactly: `@dnd-kit/core` 6.3.1, `@dnd-kit/sortable` 10.0.0, `@dnd-kit/utilities` 3.2.2. It isn't lazy-loaded; `tests/bundle.test.ts` checks it stays off the landing page (marker `DndDescribedBy`).

## Key files

- `components/builder/builder-sortable-list.tsx`: `SortableList`, the generic dnd-kit list to reuse for later Reordering tickets.
- `components/builder/builder-sortable-row.tsx`: per-row `useSortable`, mapped onto `SortableRowBinding`.
- `lib/editor-fixture.ts`: `SortableListProps` and `SortableRowBinding` (React types only).
- `lib/sortable-announcements.ts`: live-region text.
- `lib/resume-store.ts`: `moveLink`.
- `components/editor/editor-move-buttons.tsx`: disabled flags and the focus hand-off.

## Watch out for

- `SortableList` memoises `ids` on `ids.join("\u0000")` and reads `""` as no rows. A single link whose id is `""`, which the schema allows from imported JSON, would vanish from the editor; an id containing `\u0000` would split. Key the memo differently if later lists can have such ids.
- Duplicate link ids from a hand-edited import render the first link twice and confuse dnd-kit. The schema doesn't reject them yet.
- A plain tap or click on the grip counts as a pickup and a drop, and both are announced. Add a `MouseSensor` `distance` constraint if that gets noisy.
- jsdom has zero-sized elements: drag tests stub per-`li` `getBoundingClientRect`. In `builder-frame.test.ts`, the mocked clock needs `wait(1)` after a keyboard pickup before the arrow keys register. Touch tests fake `Touch` points, so a real phone and screen reader still need a manual check.
- Up/down presses are not announced; only drags are.
