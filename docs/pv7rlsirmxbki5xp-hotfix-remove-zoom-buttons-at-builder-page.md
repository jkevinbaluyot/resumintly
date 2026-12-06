---
ticket: pv7rlsirmxbki5xp
branch: pv7rlsirmxbki5xp-hotfix-remove-zoom-buttons-at-builder-page
base: main
---

# Hotfix: remove zoom buttons at builder page

## What changed

The bar above the builder preview now shows only the read-only chip ("Read-only preview" from lg, "Preview" below it, "· A4"). The zoom in/out buttons, the zoom percentage and the "Page n of N" counter are gone. The zoom buttons never did anything (they were wired to a no-op), and the user asked for the page counter to go too. The toolbar takes no props.

## Why it's built this way

- The "zoom" behind the old percentage is the fit-to-width scale, not a user zoom. `useBuilderPreviewZoom` and `lib/preview-zoom.ts` still compute it and set `--preview-zoom`, which shrinks the A4 sheet to fit the pane. Only its display was removed.
- With nothing left to show, the builder no longer keeps the page count in state, and `BuilderPreview` no longer takes a page-count callback. `BuilderPagedPreview` keeps its optional `onPageCountChange`: its own tests use it to wait for a split to finish (user decision, to keep the hotfix small).
- The toolbar lost `role="group"` / `aria-label="Preview controls"`, since it holds no controls now.
- Removed as unused: `lib/noop.ts` and the toolbar's types and sample data in `lib/builder-fixture.ts`.

## Key files

- `components/builder/builder-preview-toolbar.tsx`: the chip-only toolbar.
- `components/builder/builder-frame.tsx`: renders the toolbar and the fit scale (`--preview-zoom`).
- `components/builder/use-builder-preview-zoom.tsx`, `lib/preview-zoom.ts`: the fit-to-width scale (kept).

## Watch out for

- Don't delete `use-builder-preview-zoom.tsx` or `lib/preview-zoom.ts` because of their names: they are the fit scale.
- `tests/routes.test.ts` finds the toolbar in the built HTML through the width wrapper's class `w-[calc(210mm*var(--preview-zoom))]`. Renaming that class breaks the lookup with "the preview has no toolbar".
- `onPageCountChange` on `BuilderPagedPreview` has no production caller. A page counter added later can use it again; otherwise drop it once its tests wait for splits some other way.
