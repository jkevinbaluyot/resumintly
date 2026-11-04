---
ticket: 7rdu1bg6mvtjd725
branch: 7rdu1bg6mvtjd725-hide-label-prefix-of-skill-group-blank-label
base: main
---

# Hide the label prefix of a skill group with a blank label

## What changed

A skill group with a blank or whitespace-only label now prints only its skills, with no colon and no `<strong>`. Before, the preview and the PDF showed a line such as `: Git`. Lines with a real label are unchanged, and which groups show is unchanged.

## Why it's built this way

The space after the bold label moved into the conditional with it, following the separators in `harvard-header.tsx`, so a blank label leaves no leading space. `isText` is now exported from `lib/resume-sections.ts`, so the template and the section rules share one blank rule instead of duplicating `.trim() !== ""`.

## Key files

- `components/harvard-template/harvard-skills.tsx`: prints the label prefix.
- `lib/resume-sections.ts`: `isText`, the blank rule.

## Watch out for

- The `textOf` helper in `harvard-template.test.ts` trims and collapses whitespace, so it can't catch a stray leading space. These tests read raw `.textContent`.
- A real label with surrounding spaces (`" Tools "`) still prints as typed; trimming was out of scope.
- The builder has no form for editing skill groups yet, so the browser check set the labels through the store. When that form lands, clearing a label should give the same line.
