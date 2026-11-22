---
ticket: 6o9pm1cpmvrs719j
branch: 6o9pm1cpmvrs719j-build-education-entry-form-ui-dummy-data
base: main
---

# Build the education entry form UI with dummy data

## What changed

There is now an `EducationEntryForm`: the expanded education entry. It is an accent-bordered card with a title row (drag handle, the school name, up/down, a collapse chevron and a remove ×), then the School, Degree, Location and Dates fields. Dates shows the hint "e.g. Mon YYYY – Mon YYYY", linked with `aria-describedby`. It takes all data and handlers as props and imports no store.

`/builder` is unchanged: the Education card still shows University of the Philippines Diliman collapsed, as in the design.

## Why it's built this way

- The design shows the education entry only collapsed, so the layout copies the expanded experience form (`ExperienceEntryForm`) without the bullets.
- The title row's buttons are named from the school, falling back to "untitled entry": "Collapse University of the Philippines Diliman" (with `aria-expanded="true"`) and "Remove University of the Philippines Diliman". A blank school shows "Untitled entry" as the heading.
- `EducationEntryProps` adds `onMove(direction)`, which isn't in the Data contract. The title row's up/down buttons are in scope and need it, as in `ExperienceEntryProps`.
- `/builder` doesn't pass `expandedId`/`expandedSlot` for Education. The design shows the entry collapsed, and expanding entries is the "Expand and collapse editor entries" ticket's job. The criteria are proven by component tests instead.

## Key files

- `components/editor/editor-education-form.tsx`: `EducationEntryForm`.
- `lib/editor-fixture.ts`:
  - `EducationEditorField`, `EducationEntryEvents` and `EducationEntryProps`;
  - `educationEntryFixtures`: `design` (the example resume's UP Diliman entry) and `empty`.

## Watch out for

- The title row is a copy of the experience form's: the same markup, classes and accessible names. Extract a shared title row (e.g. `components/editor/editor-entry-title-row.tsx`) before a third form copies it, or the copies will drift.
- `educationEntryFixtures.design` is the same object as `exampleResume.education.items[0]`, not a copy, as the experience fixtures are. Don't mutate it.
- When the form is shown inside the Education list, it sits inside the list's own card, so two borders show. The experience form has the same issue.
- Wiring the slot on `/builder` adds another "Location" input. It also changes `builder-frame.test.ts`'s expected `h3` list and its "Expand University of the Philippines Diliman" button.
- The "untitled entry" test only checks the buttons' names, not their handlers. The no-store test only checks static `from "…"` imports.
