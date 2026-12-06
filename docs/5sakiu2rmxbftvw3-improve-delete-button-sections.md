---
ticket: 5sakiu2rmxbftvw3
branch: 5sakiu2rmxbftvw3-improve-delete-button-sections
base: main
---

# Improve Delete button sections

## What changed

The icon-only remove buttons on list rows (header Links, experience Bullets) and on skill categories are now red with a border and a bolder ×, and sit 8px away from the move buttons. Expanded Experience, Education and Reference entries no longer have a × in their title row: they end with a red outlined "Remove" button (trash icon and text), right-aligned below a divider. What a remove does (store update, undo toast, focus) is unchanged.

## Why it's built this way

- The row × class is one exported constant, `removeIconButtonClass` in `editor-list-row.tsx`, so the list row and the skill category stay identical.
- The row wrappers lost `-mr-1`: it let a borderless × icon line up with the fields, but a bordered box would overhang the field edge.
- The bottom button shows the text "Remove" and keeps the accessible name `Remove <name>` ("untitled entry" when blank), so it matches the app's wording and existing click targets in tests. "Delete experience" was considered and dropped.
- The skill chip × is untouched: a bordered red button doesn't fit inside the small accent pill.
- Collapsed entry rows still have no remove button; expand an entry to remove it.
- `RemoveEntryButton` follows the shape of `AddButton`.

## Key files

- `components/editor/editor-list-row.tsx`: `removeIconButtonClass` and the row ×.
- `components/editor/editor-remove-entry-button.tsx`: the bottom Remove button used by the three entry forms.
- `components/editor/editor-entry-title-row.tsx`: title row without remove (no `onRemove` prop).

## Watch out for

- The Trash2 icon keeps the default stroke width (2), while the row × uses 2.5.
- No test asserts the bottom button's red classes or its divider wrapper classes; only its icon, text, label and position are tested.
- Removing an entry is still one click with no confirmation; undo covers it.
