---
ticket: tpeuleq4mvrs3x4u
branch: tpeuleq4mvrs3x4u-build-summary-card-ui-dummy-data
base: main
---

# Build the Summary card UI with dummy data

## What changed

The builder's Editor pane shows a Summary card under the Header card, from a fixture. Its title row has a drag handle, the lines icon, "Summary", up/down buttons, the eye icon and an on/off switch. Below it is a one-row Summary field with the hint "Supports **bold**, *italic*, [link](url)". `SectionCard` now draws three kinds of title row, chosen by `fixed`: movable (no `fixed`), fixed at the top (the Header) and fixed at the bottom (for References). All handlers on `/builder` are no-ops.

## Why it's built this way

- It follows the Header card: presentational cards that take data and event props, prop types and fixtures in `lib/editor-fixture.ts`, and lucide icons.
- `SectionCardProps` is a union on `fixed`, so a fixed-top row can't take controls and a fixed-bottom row can't take `onMoveSection`. The badge text comes from `fixed`. The old `icons` and `badge` props are now `icon` and `fixed="top"`.
- The switch is a `<button role="switch" aria-checked>`, not a checkbox. Its name stays "Show <title>" whichever state it is in, and `aria-checked` carries the state. A checkbox `input` would also break the frame test that lists the Editor pane's input values.
- The drag handle is a decorative icon, as on the link rows, because dragging does nothing yet.
- The Summary field is a `<textarea rows={1}>` with `whitespace-nowrap`, so it looks like the design's single row.
- Up/down reuse `moveButton`, which is now exported from `editor-list-row.tsx`.

## Key files

- `components/editor/editor-section-card.tsx`: the title-row variants every later section card uses.
- `components/editor/editor-summary-card.tsx`: the Summary card.
- `components/editor/editor-switch.tsx`: the visibility switch.
- `components/editor/editor-text-area.tsx`: the one-row textarea field with label and hint.
- `lib/editor-fixture.ts`: `SectionTitleRow`, `SectionTitleRowEvents`, `SummaryEditorProps`, and the title-row and summary fixtures, including a long summary.

## Watch out for

- The textarea clips long text with no "…". A textarea can't show one, so this difference from the design was accepted. The clipped text also runs up to the right border.
- Because the field is one row with `whitespace-nowrap`, a newline from Enter or a paste goes onto lines nobody can see. The binding ticket (Edit the summary) should block Enter and strip newlines, or let the field grow on focus.
- `text-ellipsis` on the textarea does nothing. The textarea's classes also copy `EditorInput`'s styles by hand, so the two can drift apart.
- The hidden (switch off) look isn't designed. The Toggle section visibility ticket decides it.
- The fixed-bottom row and the long summary aren't rendered on any route. To check them by eye, add a temporary route.
- On a fresh checkout, `npx tsc --noEmit` fails on `LayoutProps` until `next build` or `next typegen` has run. Use `npm run typecheck`.
- Known differences from the design: no ellipsis; the Summary card's bottom padding is `p-4` (16px) against about 26px.
