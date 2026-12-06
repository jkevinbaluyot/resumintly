---
ticket: 11bo2fvvmxbcx2eq
branch: 11bo2fvvmxbcx2eq-fix-mobile-topbar-builder
base: main
---

# Fix Mobile Topbar builder

## What changed

Below `lg` the builder follows the mobile design. The section rail is hidden. The header stacks into two rows: the brand and save status first, then five equal buttons with the icon above a short label (Delete, Import, Export, PDF, More). The Edit/Preview switch is a bordered, rounded pill on the dot grid. The preview toolbar shows "Preview · A4" and the page count without the zoom buttons, and the preview has 16px side padding. Desktop looks the same as before.

## Why it's built this way

- Every change is a `max-lg:` or `lg:` variant, so the desktop classes stay untouched. The header turns its actions wrapper into `max-lg:contents` inside a 5-column grid instead of rendering a second, mobile-only header.
- Labels are shortened by hiding part of the text (`Import<span class="max-lg:hidden"> JSON</span>`), never by rendering two copies. The tests and the route test find controls by their full text, which stays the same.
- Each label sits inside one wrapping span. A bare span inside an `inline-flex` button with `gap-*` becomes its own flex item, which drops its space and puts the gap between the words, making desktop labels wider.
- The shortened buttons carry `aria-label` with the full name ("Export JSON", "Export PDF"), so screen readers can tell Export from PDF on mobile. `tests/routes.test.ts` accepts an aria-label only when it equals the visible full label.
- The mobile-only "Works best on desktop" note is gone; the design leaves it out. The desktop chip still reads "Read-only preview · A4".

## Key files

- `components/builder/builder-header.tsx`: the two-row mobile grid, short labels, More menu fallback position.
- `components/builder/builder-tabs.tsx`: the segmented pill.
- `components/builder/builder-preview-toolbar.tsx`: the mobile chip label and hidden zoom.

## Watch out for

- jsdom applies no CSS, so the tests check class names. The layout was compared with the design from the markup and measured in headless Chrome, but not checked on a real phone.
- Long save states ("Couldn't open your saved resume. A copy is kept.", "Not saved: storage unavailable") share 2 of the 5 columns in row 1 and wrap over several lines. The import error already gets its own full-width row; these don't.
- In browsers without anchor positioning, the More menu falls back to `top-36` below `lg`, a guess at the header's height. It can overlap the buttons when the import error row shows, and no test covers it.
- `builder-frame.test.ts` matches the Import JSON button's full class string, so any class change there needs that test updated.
