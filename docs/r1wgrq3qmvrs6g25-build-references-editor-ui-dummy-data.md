---
ticket: r1wgrq3qmvrs6g25
branch: r1wgrq3qmvrs6g25-build-references-editor-ui-dummy-data
base: main
---

# Build the references editor UI with dummy data

## What changed

The builder's Editor pane now ends with a References card, from fixtures. Its title row is the fixed-at-bottom variant (lock, "Fixed at bottom", "2 entries", eye and switch, no move buttons). Below it, a segmented control picks the mode: "Show entries" or `"Available upon request"`. In "Show entries" mode the card lists one collapsed row per reference ("Maria Santos · Northwind Labs" with "Engineering Manager" on the right, "David Chen · Brightline Studio" with "CTO") and a dashed "Add reference" button. In "Available upon request" mode the rows and the button are hidden. All handlers on `/builder` are no-ops.

## Why it's built this way

- It follows the Education and Experience cards: `SectionCard` with `fixed="bottom"`, then `EntryList` with `EntryListRow`. The role goes in the row's `secondary` slot, where the other cards put dates. The segmented control is what makes References differ, so it is a separate card rather than a shared one for all three.
- No radio or segmented component existed, so `ReferencesModeControl` is new: a `role="radiogroup"` of two `<button role="radio">` with `aria-checked`, a roving `tabIndex`, and arrow keys that pick and focus the next option. Buttons, not `<input type="radio">`, so the builder's input-value tests are unaffected.
- The second option's label keeps its literal quotes, as in the design. Hiding the rows in "Available upon request" mode was the user's choice; the design doesn't show that mode.
- Rows come from `exampleResume.references` through `referenceRows`, so the fixture matches the preview. The label is "name · company", trimmed, with blanks dropped, through the `joinParts` helper that `experienceRows` and `educationName` share; the role is trimmed too; email and phone stay out of the row.
- `lib/editor-fixture.ts` re-exports `REFERENCES_MODES` and `ReferencesMode`, because editor components may not import `lib/resume-schema` (see "Watch out for").

## Key files

- `components/editor/editor-references-card.tsx`: the card (`ReferencesEditorCard`); takes an optional `expandedSlot` for the reference form ticket.
- `components/editor/editor-references-mode.tsx`: the segmented control (`ReferencesModeControl`).
- `lib/editor-fixture.ts`: `referenceRows`, `ReferencesEditorEvents` (adds `onModeChange`), `ReferencesSectionData` (adds `mode`), `referencesEditorFixture`, `referencesEditorOnRequestFixture`.
- `components/builder/builder-frame.tsx`: places the card after Experience.

## Watch out for

- `components/editor/editor-header-card.test.ts` holds an import allow-list for every `components/editor/*.tsx` file. A test for another card won't catch a bad import; run that file too.
- With no-op handlers, the arrow keys move focus to an option that stays unchecked (`tabIndex=-1`) until `onModeChange` updates `mode`. Check it again when the store is wired.
- In "Available upon request" mode the title row still says "2 entries".
- A reference with a blank name and company shows "Untitled entry" and its buttons say "untitled entry", from `EntryListRow`'s fallback.
- Two references with the same name and company get identical button names, as two identical experience rows do. Skills tells them apart with `uniqueNames`; do the same if it matters.
- The mode control ignores arrow keys with Alt, Ctrl, Meta or Shift held, so Alt+←/→ still goes back and forward.
- The card sits after Experience because Skills isn't merged yet. The Skills branch edits `builder-frame.tsx`, its test and `lib/editor-fixture.test.ts` too; when merging, References goes last.
- Known differences from the design: the mode labels are `text-sm` (the design looks ~13px; no token fits) and the picked option uses `bg-accent/15`, a little bluer than the design's teal.
