---
ticket: zguil60jmx5kikyt
branch: zguil60jmx5kikyt-fix-builder-height
base: main
---

# Fix Builder Height

## What changed

The builder now fills the viewport exactly. Before, the page grew taller than the viewport (about 1700px in an 883px window), so an outer page scrollbar appeared, the builder's toolbar scrolled out of view and an empty band showed below the builder. The Editor and Preview pane sections in `builder-frame.tsx` are now `relative`, so anything absolutely positioned inside a pane stays inside that pane's scroll box.

## Why it's built this way

- Root cause: the editor cards' `sr-only` live regions (`<p role="status" className="sr-only">`) are `position: absolute`. Their nearest positioned ancestor was the shared `relative` wrapper around both panes, outside the scrolling `<section>`. The scroll box therefore didn't clip them, and they stretched the document.
- `relative` is a class, not an inline style, so the inactive pane's `max-lg:absolute` (from `inactivePane`) still wins below `lg`. Tailwind emits `.relative`, then `max-lg:absolute`, then `print:static`.
- Print is unchanged: the Preview keeps `print:static` and the Editor is `print:hidden`.
- The regression test checks classes, since jsdom has no layout. It follows the pane tests added in "size the hidden tab pane like the shown one".

## Key files

- `components/builder/builder-frame.tsx`: the Editor and Preview pane sections.
- `components/builder/builder-frame.test.ts`: "absolutely positioned content, like the cards' sr-only live regions, is positioned within its own pane".

## Watch out for

- Any `sr-only` or absolutely positioned element in a pane must have a positioned ancestor inside that pane. The new test catches plain `.sr-only` and `.absolute` classes only. Variant classes (`max-lg:absolute`, `[&>div]:absolute`) and inline `position` styles are not checked.
- jsdom can't measure page height. To check a layout change for real, build the site and compare `document.documentElement.scrollHeight` with `innerHeight` in a browser.
