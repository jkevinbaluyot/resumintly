---
ticket: vukmbtt5mvn60jpe
branch: vukmbtt5mvn60jpe-edit-experience-entries
base: main
---

# Edit experience entries

## What changed

The Experience card in `/builder` now reads and writes the store's `experience.items`. "Add experience" appends an entry with one empty bullet and opens it with focus in Company. Company, Job title, Location, Dates and each bullet's text edit the store, so the preview (with limited Markdown in bullets), the collapsed row, the count and the autosave follow. The entry's × removes it, and each bullet's × removes that bullet. Enter in a bullet inserts an empty bullet directly below it and focuses it. "+ Add bullet" appends one and focuses it.

## Why it's built this way

- `BuilderExperienceEditor` copies `builder-education-editor.tsx`: narrow selectors, `null` until hydrated, `addItem` returns the id of the entry to open, and the frame keys the card on `replacements` so imports, undo and "Start blank" remount it collapsed.
- Bullets have their own store actions (`addBullet(itemId, afterBulletId?)`, `updateBullet`, `removeBullet`, through a `withBullets` helper shaped like `withSkills`), so the component never builds the next bullet array itself. `addBullet` returns the new bullet's id.
- A new entry's empty bullet comes from `BLANK_ITEMS.experience`, with a fresh id on each add, so the store tests cover it.
- Bullets are `{ id, text }` and every bullet event takes the bullet id, not its index. The ticket's data contract still says index; the code changed that before this ticket.
- `ExperienceEntryEvents.onAddBullet` takes an optional `afterBulletId`: Enter passes the current bullet, "+ Add bullet" passes nothing (the form wraps it in `() => onAddBullet()` because `AddButton` passes the click event).
- Focus after adding reuses `useFocusAfterChange` from `editor-skill-category.tsx`. A `ref` on the bullets `<ul>` finds the new input, which is the only form markup change, and it renders nothing. Enter is ignored during IME composition.

## Key files

- `components/builder/builder-experience-editor.tsx`: the container. Its `noop` handlers (`onMove`, `onMoveBullet`, `onMoveSection`, `onToggleVisible`) are the seams for the reorder and visibility tickets.
- `components/editor/editor-experience-form.tsx`: Enter handling and focus of a new bullet.
- `lib/resume-store.ts`: the bullet actions and `BLANK_ITEMS.experience`.
- `components/builder/builder-frame.test.ts`: the add, edit, remove, bullet, Enter, Markdown and same-markup tests, with helpers `experienceCard`, `experienceButton`, `experienceInput`, `bulletInputs` and `previewExperience`.

## Watch out for

- Removing a bullet with its own × leaves focus on `<body>` (worst when the last bullet goes). The Skills card moves focus with `expectFocus("remove", …)`; this form doesn't yet.
- Holding Enter adds an empty bullet per key repeat.
- There is no autosave/reload test for experience edits, unlike education.
- Blank bullets and blank entries don't show in the preview (`visibleExperience` in `lib/resume-sections.ts`).
- `builder-frame.test.ts` now has five copies of the id-stripping markup comparison (`sameCardMarkup` plus four inline ones); a later change could share one.
- "Northwind Labs" appears in both the Experience and References sections of the example preview: scope preview queries with `previewExperience`.
