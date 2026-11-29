---
ticket: 0pxt4k2amvn623xx
branch: 0pxt4k2amvn623xx-reorder-experience-bullets
base: 1gfntef4mvn61imv-reorder-entries-within-section
---

# Reorder experience bullets

## What changed

The open experience entry's bullets can be reordered with the up/down buttons, mouse or touch drag, or Space plus the arrow keys. Up is disabled on the first bullet and down on the last. Every move goes through the store's new `moveBullet(itemId, from, to)`, so the preview and the saved resume follow. Moves are announced in a live region of their own, separate from the one for entries. The same move made twice gets a trailing no-break space, so the live region still reads it out. While a bullet is dragged, the other bullets stay in place and an accent line shows where it will land: below the target bullet when dragging down, above it when dragging up. The dragged bullet gets the surface background, so the row under it doesn't show through.

## Why it's built this way

- This follows the entry and header-link pattern. `ExperienceEntryForm` takes an optional `sortableBullets: SortableItems`, and `builder-experience-editor.tsx` passes in a module-level `SortableBulletList` (itemName "bullet"). Without the prop, the bullets render as a plain `<ul>`, as before.
- The bullet list has its own dnd-kit `DndContext`, nested inside the open entry's row. The open entry's title-row grip drags the entry in the outer context, and the bullet handles drag only in the inner one, so a bullet drag can't move the entry. No extra code was needed for this; tests guard it.
- The drop line is opt-in: `SortableList` takes `dropIndicator`, and only the bullets set it. With the flag, the list uses a sorting strategy that moves no rows (`keepRowsInPlace`), as in the design. `SortableRow` passes the side (`"before"`/`"after"`) as a flat `dropIndicator` field on `SortableRowBinding`, and `ListRow` draws an `aria-hidden` `bg-accent` span. Without the field, the markup is unchanged, so links, entries and skills look and behave as before.
- The line's insets come from `ListRow`'s own classes: `left-8 right-2` on rows with `highlightFocus` (bullets), `left-6 right-0` otherwise. It runs from the input's left edge to the right edge of the fields above.
- `moveItem`, `moveLink` and `moveBullet` share one `moved(items, from, to)` helper in `lib/resume-store.ts`.

## Key files

- `lib/resume-store.ts`: `moveBullet` and the shared `moved` helper.
- `components/builder/builder-sortable-list.tsx`, `components/builder/builder-sortable-row.tsx`: the `dropIndicator` option.
- `components/editor/editor-list-row.tsx`: draws the drop line.
- `components/editor/editor-experience-form.tsx`: `sortableBullets`; `bulletsRef` now sits on the wrapper `<div>`, since `SortableList` renders its own `<ul>`.
- `components/builder/builder-experience-editor.tsx`: the wiring.

## Watch out for

- The drop line's position was checked by class names only (jsdom applies no styles), not in a browser.
- With `dropIndicator` on, rows don't move aside, so any list that opts in must show the line or users get no hint of the drop position.
- The page now has one more dnd-kit live region (bullets). In tests, query all `[id^="DndLiveRegion"]`.
- After a mouse drag in `builder-frame.test.ts`, wait out the autosave delay: dnd-kit blocks clicks for 50 ms after a drag, and on the mocked clock that leaks into later tests.
- The keyboard pickup helper is copied in three new `builder-frame.test.ts` tests; fold it into one if you add more.
