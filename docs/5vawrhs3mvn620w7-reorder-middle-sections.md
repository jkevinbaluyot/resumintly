---
ticket: 5vawrhs3mvn620w7
branch: 5vawrhs3mvn620w7-reorder-middle-sections
base: main
---

# Reorder the middle sections

## What changed

The Editor pane draws the Summary, Education, Experience and Skills cards in `settings.sectionOrder`, between the fixed Header card and the fixed References card. Users can move a middle card by dragging its title row's grip (mouse, touch, or Space plus the arrow keys) or with its up/down buttons. Up is disabled on the first middle card and Down on the last. Every move goes through the new store action `moveSection(from, to)`, so the preview and the saved resume follow. Button moves are announced in a live region ("Moved section 4 to position 3 of 4."), and drags are announced by dnd-kit. Hidden sections move like visible ones.

## Why it's built this way

- It follows skill-category reordering: a module-level `SortableList` wrapper with `itemName="section"`, `useBuilderMoveButtons`, and an sr-only status line.
- Each card draws its own title row, so the list can't pass props into it. The row binding and the disabled flags reach the row through the `SectionTitleRowSortable` context, the way `EntryTitleRowSortable` works for entries. The move handler is an `onMoveSection` prop on each builder editor.
- Only the title grip gets the section handle. The link, entry, bullet and category lists inside a card keep their own `DndContext`s and handles.
- Outside a section list, `DragHandle` draws the same decorative grip as before, so the title row's markup is unchanged.
- Header and References are rendered outside the list, so they can't be moved.
- The section rail keeps its fixed order: the ticket doesn't cover it.

## Key files

- `components/builder/builder-section-list.tsx`: the sortable list of the four middle cards.
- `components/editor/editor-section-card.tsx`: the `SectionTitleRowSortable` context and the title row's grip and move buttons.
- `lib/resume-store.ts`: `moveSection`.

## Watch out for

- `editor-section-card.tsx` is now `"use client"` because it calls `useContext`. Every caller is already a client component.
- Some older drag tests in `builder-frame.test.ts` exclude the section grips by aria-label ("Drag Education", "Drag Experience", "Drag Skills"). Renaming a section breaks those queries.
- In tests, node:test's mock timers skip dnd-kit's zero-delay `setTimeout` while another timer is pending. Let the autosave timer run (`wait(AUTOSAVE_DELAY_MS)`) before a keyboard pickup.
- No test checks that an open education or experience entry stays open after its section moves.
- Mouse and touch drags are only checked through dnd-kit's sensors. The jsdom tests cover only the keyboard.
