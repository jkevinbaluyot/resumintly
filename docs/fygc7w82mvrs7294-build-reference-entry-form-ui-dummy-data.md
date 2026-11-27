---
ticket: fygc7w82mvrs7294
branch: fygc7w82mvrs7294-build-reference-entry-form-ui-dummy-data
base: main
---

# Build the reference entry form UI with dummy data

## What changed

There is now a `ReferenceEntryForm`: the expanded reference entry. It is an accent-bordered card with a title row (drag handle, the reference's name, up/down, a collapse chevron and a remove ×), then the Name, Title, Company, Email (`type="email"`) and Phone (`type="tel"`) fields, each with a visible label. It takes all data and handlers as props and imports no store. `/builder` is unchanged: the references still show collapsed, as in the design.

## Why it's built this way

- The design shows references only collapsed, so the form copies the education form (`EducationEntryForm`): the same card classes, the shared `EntryTitleRow` and `TextField`. `TextField` already took a `type`.
- The title row shows the name alone as its heading, but its buttons are named by `referenceName` ("name · company"): "Collapse Maria Santos · Northwind Labs". That matches the collapsed row's "Expand Maria Santos · Northwind Labs", so Expand and Collapse name the same entry, as Education does. `referenceRows` now uses `referenceName` too; its output is unchanged.
- `ReferenceEntryProps` adds `onMove(direction)`, which isn't in the Data contract: the title row's up/down buttons need it. Education did the same.
- `/builder` doesn't pass `expandedId`/`expandedSlot` for References (the user's choice, following Education). Expanding is the "Expand and collapse" ticket's job, so the criteria are proven by component tests.

## Key files

- `components/editor/editor-reference-form.tsx`: `ReferenceEntryForm`. Plug it into `ReferencesEditorCard`'s `expandedSlot`.
- `lib/editor-fixture.ts`: `referenceName`, `ReferenceEditorField`, `ReferenceEntryEvents`, `ReferenceEntryProps`, and `referenceEntryFixtures` (`design`: Maria Santos from `exampleResume`; `empty`: id `reference-new`).

## Watch out for

- No test renders the form inside the References card's slot. Add one when "Edit references" wires it in (`expandedId="reference-maria"`).
- Wiring the slot on `/builder` adds Name/Title/Company/Email/Phone inputs and an `h3`, which changes `builder-frame.test.ts`'s expected heading and chevron lists and its input-count tests.
- Inside the list card, the expanded form shows two borders, as Experience and Education do.
- `type="email"` makes the browser mark a bad address `:invalid`, but nothing shows it to the user yet.
- Every field sets `autoComplete="off"` (`TextField` now takes `autoComplete`): autofill would offer the user's own name, email and phone for someone else's. Some browsers ignore `off` for addresses.
- The heading shows the name alone, so a reference with only a company is headed "Untitled entry" while its buttons say "Collapse Acme", as Education does. A test pins this; change both forms together.
- Sharing types: `ReferenceEntryProps` repeats `EducationEntryProps` with another item type. Fold them into one generic in a refactor of its own.
- The styling test lists the card's classes one by one; a harmless class change breaks it.
- A fresh worktree needs `npx next typegen` before `npx tsc --noEmit` (missing `LayoutProps`).
