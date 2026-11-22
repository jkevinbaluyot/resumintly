---
ticket: t5b9h9rxmvrs4d03
branch: t5b9h9rxmvrs4d03-build-skills-editor-ui-dummy-data
base: main
---

# Build the skills editor UI with dummy data

## What changed

The builder's Editor pane shows a Skills card after the Experience card, from a fixture. Its title row reads "3 categories". Each category is a block with a decorative drag handle, a label input, up/down buttons and a remove ×. Under the label sit the skill chips: small pills with a decorative handle, an input sized to its text and a 24px × target, which wrap onto new lines. Each category ends with a dashed "+ Add" pill, and the card ends with "Add category". All handlers on `/builder` are no-ops.

## Why it's built this way

- It follows the Education card (`SectionCard` with a `count`) and the bullets block of the Experience form (inputs, remove buttons, `AddButton`). Types and fixtures live in `lib/editor-fixture.ts`. The card imports no store.
- A category is written as its own markup, not a `ListRow`: `ListRow` has a single content slot, while a category's chips sit under its label row. `MoveButtons` is reused.
- Chips get their own small `<input>`, since `EditorInput` is always full width. The input uses `field-sizing-content`, with `size={Math.max(value.length, 1)}` as a fallback for browsers without `field-sizing`.
- Skills and experience bullets have ids: resume schema version 2 stores each as `{ id, text }`, and `migrateResume` upgrades version 1 strings, both saved and imported. Chips and bullet rows are keyed by id. `onSkillChange` and `onRemoveSkill` take `(categoryId, skillId)`; the bullet handlers take the bullet id. `hasText` reads a list item's `text`.
- Names come from `uniqueNames` (`lib/unique-names.ts`), so no two controls share one. `<name>` below is the label or text, trimmed. A blank one is "untitled category N" or "untitled skill N". A repeated one, ignoring case, adds its position: "Tools (category 3)".
  - The label input is "Category N label" and the up/down buttons are "Move <name> up/down".
  - The remove button is "Remove category <name>".
  - A chip input is "<category name> skill N", and a chip × is "Remove <skill name> from <category name>".
  - "+ Add" is "Add skill to <name>".
- The chip and category × buttons are always visible. The design image doesn't show them, but the ticket asks for them.
- The `design` fixture is `exampleResume.skills`, so the card matches the preview. `skillsEditorFixtures` also has an empty category and a many-chips variant. `categoryCount` writes "1 category" or "N categories".

## Key files

- `components/editor/editor-skills-card.tsx`: the card.
- `components/editor/editor-skill-category.tsx`: one category block.
- `components/editor/editor-skill-chip.tsx`: one chip.
- `lib/editor-fixture.ts`: `SkillsEditorProps`, `SkillsEditorEvents`, `categoryCount`, `skillsEditorFixtures`.

## Watch out for

- New skills and bullets need an id: when wiring "+ Add" or "Add bullet", create `{ id: createId(), text: "" }`.
- The chip input has `outline-none` and no focus style of its own, so keyboard focus shows only as the caret. Other editor inputs use `focus-visible:outline-accent`.
- Chip wrapping and sizing are tested only by class and `size` (jsdom does no layout). The many-chips and empty-category variants aren't on any route; check them by eye with a temporary route.
- The card always shows the fixture and ignores the store.
- Known differences from the design: the category and chip × buttons; slightly tighter gaps inside chips; the "+" of "+ Add" is the `Plus` icon.
