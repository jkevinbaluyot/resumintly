---
ticket: t5b9h9rxmvrs4d03
branch: t5b9h9rxmvrs4d03-build-skills-editor-ui-dummy-data
base: main
---

# Build the skills editor UI with dummy data

## What changed

The builder's Editor pane shows a Skills card after the Experience card, from a fixture. Its title row reads "3 categories". Each category is a block with a decorative drag handle, a label input, up/down buttons and a remove ×. Under the label sit the skill chips: small pills with a decorative handle, an input sized to its text and a small ×, which wrap onto new lines. Each category ends with a dashed "+ Add" pill, and the card ends with "Add category". All handlers on `/builder` are no-ops.

## Why it's built this way

- It follows the Education card (`SectionCard` with a `count`) and the bullets block of the Experience form (inputs, remove buttons, `AddButton`). Types and fixtures live in `lib/editor-fixture.ts`. The card imports no store.
- A category is written as its own markup, not a `ListRow`: `ListRow` has a single content slot, while a category's chips sit under its label row. `MoveButtons` is reused.
- Chips get their own small `<input>`, since `EditorInput` is always full width. The input uses `field-sizing-content`, with `size={Math.max(value.length, 1)}` as a fallback for browsers without `field-sizing`.
- Names:
  - The label input is "Category N label" and the up/down buttons are "Move <label> up/down".
  - The remove button is "Remove category <label>".
  - A chip input is "<label> skill N", and a chip × is "Remove skill <text>".
  - "+ Add" is "Add skill to <label>".
  - Blank text becomes "untitled category" or "untitled skill".
- The chip and category × buttons are always visible. The design image doesn't show them, but the ticket asks for them.
- The `design` fixture is `exampleResume.skills`, so the card matches the preview. `skillsEditorFixtures` also has an empty category and a many-chips variant. `categoryCount` writes "1 category" or "N categories".

## Key files

- `components/editor/editor-skills-card.tsx`: the card.
- `components/editor/editor-skill-category.tsx`: one category block.
- `components/editor/editor-skill-chip.tsx`: one chip.
- `lib/editor-fixture.ts`: `SkillsEditorProps`, `SkillsEditorEvents`, `categoryCount`, `skillsEditorFixtures`.

## Watch out for

- Chips are plain strings, so they are keyed by index. Once removing is wired up, removing a middle chip will move focus and input state to the wrong chip. The Edit skill categories ticket should add stable keys.
- Two chips with the same text share a "Remove skill X" name. Their inputs stay distinct, because inputs are named by position.
- The chip input has `outline-none` and no focus style of its own, so keyboard focus shows only as the caret. Other editor inputs use `focus-visible:outline-accent`.
- The chip × hit area is 14px (`size-3.5`).
- Chip wrapping and sizing are tested only by class and `size` (jsdom does no layout). The many-chips and empty-category variants aren't on any route; check them by eye with a temporary route.
- The card always shows the fixture and ignores the store.
- Known differences from the design: the category and chip × buttons; slightly tighter gaps inside chips; the "+" of "+ Add" is the `Plus` icon.
