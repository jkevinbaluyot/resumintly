---
ticket: g33zsgrfmvn61omr
branch: g33zsgrfmvn61omr-scale-preview-fit-small-screens
base: main
---

# Scale the preview to fit small screens

## What changed

The preview's zoom is no longer a fixed 76%. It is the largest whole percent at which a 210mm sheet fits the preview pane's content box, capped at 76%, and it refits on every window `resize` (rotating a phone fires one). The same number drives `--preview-zoom` and the toolbar's zoom %. Below `lg`, a "Works best on desktop" note sits right before the Export PDF button. Printing still resets the zoom to 100%.

## Why it's built this way

- Scaling uses the existing CSS `zoom` wrapper (`[zoom:var(--preview-zoom)] print:[zoom:1]`), not `transform: scale()` as the ticket first said. The user chose this: `zoom` shrinks the layout box, so no extra width/height compensation is needed to avoid horizontal scroll, and Paged.js already has fixes for zoom (`StopResizeHandling`, the `KeepTogether` gap fix). The zoom sits on a wrapper outside `BuilderPreview`, so a refit never re-splits the pages.
- The fit applies at every width, not only below `lg`, so narrow desktop windows stop scrolling sideways too. 76% stays the cap and the prerender value; `tests/routes.test.ts` pins `--preview-zoom:0.76` and "76%" in the static HTML.
- `useBuilderPreviewZoom` uses `useSyncExternalStore` on window `resize` with 76 as the server snapshot. React re-reads the snapshot after mount, when the ref is attached, so the first client paint is already fitted. An unmeasured width (0, as in jsdom) keeps 76.
- The percent is rounded down (and at least 1%, since CSS reads `zoom: 0` as 100%) so the sheet never overflows.
- The desktop note is CSS only (`lg:hidden`), the same breakpoint as the Edit/Preview tabs.

## Key files

- `lib/preview-zoom.ts`: the fit calculation and `MAX_PREVIEW_ZOOM`.
- `components/builder/use-builder-preview-zoom.tsx`: measures the padded preview wrapper and refits on resize.
- `components/builder/builder-frame.tsx`: feeds the zoom to `--preview-zoom` and the toolbar.

## Watch out for

- The builder header is one non-wrapping row (~850px of content) and doesn't fit a 390px screen; the page still scrolls sideways on phones and the note and Export PDF sit off-screen. This predates this branch and needs a mobile header design.
- The zoom refits only on window `resize`, not on pane-only width changes (e.g. a classic scrollbar appearing in the `overflow-y-auto` preview section). Rounding down gives some slack; a `ResizeObserver` would close the gap.
- The hook's snapshot reads `getComputedStyle` and `clientWidth` on every `BuilderFrame` render, which forces a layout per render. Caching the width in the resize callback would avoid it.
- jsdom applies no Tailwind, so the padding subtraction is untested; tests stub `clientWidth` only.
- The −/+ toolbar buttons are still no-ops; manual zoom is out of scope.
