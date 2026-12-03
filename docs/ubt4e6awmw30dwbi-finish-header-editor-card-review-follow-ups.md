---
ticket: ubt4e6awmw30dwbi
branch: ubt4e6awmw30dwbi-finish-header-editor-card-review-follow-ups
base: main
---

# Finish the Header editor card review follow-ups

## What changed

Removing a header link by keyboard now moves focus to the next row's Remove button, else the previous row's, else "Add link". The Delete dialog no longer prerenders the example name, so `out/builder.html` holds no example header values. Field labels and the "Links"/"Bullets" group headings share `fieldLabelClass`. New tests pin the empty card after Delete and reload, and the whole `/builder` heading outline.

## Why it's built this way

- Focus after remove reuses `useFocusAfterChange` (the skills card's hook) instead of changing the shared `ListRow`; the card picks the target because it owns the rows.
- Move buttons keep `disabled`: the existing hand-off to the row's other move button already keeps focus in the row at both ends, so `aria-disabled` wasn't needed.
- The card already waited for `useResumeStoreHydrated()`; only the Delete dialog's name leaked into the prerender, so it gets `hydrated ? fullName : ""`.
- Heading outline decision: keep both `h1`s. "Resume editor" (sr-only) heads the Editor pane with card `h2`s; the resume name is an `h1` because it heads its own printed document, and the Editor pane is `print:hidden`.

## Key files

- `components/editor/editor-header-card.tsx`: `removeFocusTarget` and the focus hook wiring
- `components/editor/editor-field.tsx`: `fieldLabelClass`
- `components/builder/builder-frame.tsx`: hydration gate on the Delete dialog's name
- `tests/routes.test.ts`: "/builder prerenders no example header values"

## Watch out for

- `removeFocusTarget` finds buttons by the `Remove link ` aria-label prefix under `:scope > ul`; renaming the row's item name or wrapping the list's `ul` breaks it. Only the sortable path has focus tests.
- `useFocusAfterChange` still lives in `editor-skill-category.tsx` though the header, skills and experience cards use it.
- The routes test skips the header `location`; the prerendered page currently has none, so it could be added.
- `npm run build` sometimes exits 1 with a Next.js `SecurityFatalError` (installed version flagged as vulnerable) after writing `out/`; a rerun passes.
