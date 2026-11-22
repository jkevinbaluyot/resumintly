---
ticket: 6o9pm1cpmvrs719j
branch: 6o9pm1cpmvrs719j-build-education-entry-form-ui-dummy-data
base: main
---

# Build the education entry form UI with dummy data

## What changed

There is now an `EducationEntryForm`: the expanded education entry. It is an accent-bordered card with a title row (drag handle, the school name, up/down, a collapse chevron and a remove ×), then the School, Degree, Location and Dates fields. Dates shows the hint "e.g. Mon YYYY – Mon YYYY", linked with `aria-describedby`. It takes all data and handlers as props and imports no store.

The expanded forms now share their parts: `EntryTitleRow` (the title row) and `DatesField` (Dates with its hint). `ExperienceEntryForm` uses both. Its title row's placeholder ("Untitled entry") is now muted italic, like the collapsed row's, and a heading shows its full text on hover.

Education entries are now named by `educationName`, "school · degree" (whichever is set), in both the collapsed row and the expanded form. On `/builder` the row's buttons read "Expand University of the Philippines Diliman · B.S. Computer Science". Otherwise `/builder` is unchanged: the entry still shows collapsed, as in the design.

## Why it's built this way

- The design shows the education entry only collapsed, so the layout copies the expanded experience form (`ExperienceEntryForm`) without the bullets.
- Buttons are named by school and degree, not school alone, so two degrees at one school ("B.S." and "M.S.") don't share "Remove University of the Philippines Diliman". This is the same reason experience uses "company · title". Both views call `educationName`, so "Expand X" and "Collapse X" always name the same entry. Blank falls back to "untitled entry". The heading shows the school only, or "Untitled entry" when it's blank.
- `EducationEntryProps` adds `onMove(direction)`, which isn't in the Data contract. The title row's up/down buttons are in scope and need it, as in `ExperienceEntryProps`.
- `/builder` doesn't pass `expandedId`/`expandedSlot` for Education. The design shows the entry collapsed, and expanding entries is the "Expand and collapse editor entries" ticket's job. The criteria are proven by component tests instead.

## Key files

- `components/editor/editor-education-form.tsx`: `EducationEntryForm`.
- `components/editor/editor-entry-title-row.tsx`: `EntryTitleRow`, shared by the expanded forms. Use it for References too.
- `components/editor/editor-dates-field.tsx`: `DatesField`.
- `lib/editor-fixture.ts`:
  - `educationName`, used by `educationRows` and the form;
  - `EducationEditorField`, `EducationEntryEvents` and `EducationEntryProps`;
  - `educationEntryFixtures`: `design` (the example resume's UP Diliman entry) and `empty`.

## Watch out for

- `educationEntryFixtures.design` is the same object as `exampleResume.education.items[0]`, as `experienceEntryFixtures.threeBullets` is `northwind`. Don't mutate either.
- When the form is shown inside the Education list, it sits inside the list's own card, so two borders show. The experience form has the same issue.
- Wiring the slot on `/builder` adds another "Location" input. It also changes `builder-frame.test.ts`'s expected `h3` list and its "Expand University of the Philippines Diliman · B.S. Computer Science" button.
- Collapse unmounts the focused button, so focus drops to `<body>`. The expand/collapse ticket should move focus to the row's Expand button.
- Remove deletes with one click, right next to Collapse. Whoever wires it to the store should decide on a confirmation or an undo.
- Two entries with the same school and the same degree still share a name. `lib/unique-names.ts` handles that case, but it needs the whole list, which the form doesn't get.
