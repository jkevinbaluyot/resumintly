---
ticket: xapi4lycmvrs6exc
branch: xapi4lycmvrs6exc-build-experience-entry-form-ui-dummy-data
base: 9nytn8zhmvrs4b89-build-entry-list-ui-dummy-data
---

# Build the experience entry form UI with dummy data

## What changed

On `/builder`, the Experience card now shows the Northwind Labs entry expanded, as in the design. The expanded entry is an accent-bordered card with:

- a title row: drag handle, the company name, up/down, a collapse chevron and a remove ×;
- the Company, Job title, Location and Dates fields, with the hint "e.g. Mon YYYY – Mon YYYY" under Dates;
- a "Bullets" list: one row per bullet, each with a drag handle, an input, up/down and remove;
- a dashed "Add bullet" button.

A focused bullet row is tinted and its input shows the accent ring. Every handler on `/builder` is a no-op.

## Why it's built this way

- It follows the Header card's Links list and the collapsed entry row.
  - The bullets reuse `ListRow`, `EditorInput` and `AddButton`, and sit in a `role="group"` labelled "Bullets". Their buttons are named by position: "Remove bullet 2", "Move bullet 2 up".
  - The title row copies `EntryListRow`'s markup.
  - Its buttons are named from the company, falling back to the title, then to "untitled entry": "Collapse Northwind Labs" (with `aria-expanded="true"`) and "Remove Northwind Labs".
- `ListRow` has a new optional `highlightFocus` prop for the focused-row tint. It only adds classes, so a row without it renders exactly as before; a header-card test checks that markup.
- `ExperienceEntryProps` adds `onMove(direction)`, which isn't in the Data contract. The design's title row has up/down buttons; they move the whole entry, which the entry list already reports as `onMove(id, direction)`.
- Bullets have no ids, so the events take an index (`onBulletChange(index, text)` and the others).
- `expandedId` and `expandedSlot` are set in `builder-frame.tsx` only. `experienceEditorFixture` stays all collapsed, which keeps the card and fixture tests about the collapsed list valid.

## Key files

- `components/editor/editor-experience-form.tsx`: `ExperienceEntryForm`, the expanded entry. Education and References forms can follow it.
- `lib/editor-fixture.ts`:
  - `ExperienceEditorField`, `ExperienceEntryEvents` and `ExperienceEntryProps`;
  - `experienceEntryFixtures`: three bullets, one empty bullet, and a bullet with `**bold**` markers.
- `components/editor/editor-list-row.tsx`: the `highlightFocus` prop.

## Watch out for

- The expanded card sits inside the Experience list's own card, so two borders show. In the design, the expanded card takes the list card's place at full width. The "Expand and collapse" ticket could let the slot break out of the list's padding.
- Bullets use their index as the React key. Once remove and move are wired up, focus and the caret will stay on the same slot while its text changes. Give bullets stable keys in "Edit experience entries" or "Reorder experience bullets".
- One `builder-frame.test.ts` loading-state test counts only the Header card's inputs, because the fixture form renders before the store loads. Remove that filter once the entry reads the store.
- The Header card and this form both have a "Location" input. Tests that find an input by its label alone get the Header's one.
- The focus tint and ring are tested by class names only, since jsdom applies no styles. Check them in a browser.
- The form's field labels use the shared, muted `EditorField` style, a little dimmer than in the design.
