---
ticket: gfuaepy6mvn60vdy
branch: gfuaepy6mvn60vdy-switch-tabbed-editing-on-small-screens
base: main
---

# Switch to tabbed editing on small screens

## What changed

Below the `lg` breakpoint (1024px), `/builder` shows Edit and Preview tabs above one pane at a time instead of the side-by-side split. At `lg` and up the tabs are hidden and the split screen is back, whichever tab was last picked. Both panes stay mounted. The hidden pane is still laid out, so its scroll position survives and Paged.js keeps re-splitting the preview while it's hidden. Clicking Edit puts focus back on the editor field last used. The section rail stays visible on phones.

## Why it's built this way

- The breakpoint switch is CSS only (`max-lg:` / `lg:` classes). Only the selected tab is React state. Nothing reads `window` or `matchMedia` during render, so the prerendered HTML matches the client.
- The unselected pane gets `max-lg:invisible max-lg:absolute max-lg:inset-0`, never `hidden` or `display: none`. Paged.js and `lib/release-tall-blocks.ts` measure with `getBoundingClientRect`, which returns zero sizes under `display: none` and makes the preview fall back to the unsplit resume. `visibility: hidden` also keeps the pane out of the tab order and the accessibility tree, so the panes don't need `inert`.
- Both panes sit in a `relative` wrapper under the tablist, not directly in `<main>`. That way the hidden pane covers exactly the shown pane's box. When it also covered the tab bar it was taller, and the editor's `scrollTop` got clamped while it was hidden.
- `BuilderTabs` follows the WAI-ARIA tabs pattern with automatic activation: roving tabindex, and the arrow keys, Home and End move between tabs. `onSelect(tab, by)` tells a click (pointer, Enter or Space) from a key move. Only a click on Edit refocuses the editor field (after `flushSync` makes the pane visible), so arrow keys leave focus on the tablist.
- The preview has `print:visible print:static`. Print rules come after the `max-lg` rules in the built CSS, and a printed A4 page is narrower than 64rem, so the preview still prints with the Edit tab selected.

## Key files

- `components/builder/builder-tabs.tsx`: the tablist and panel ids.
- `components/builder/builder-frame.tsx`: tab state, the pane wrapper, `inactivePane`, the editor focus memory.

## Watch out for

- At `lg` and up, both panes keep `role="tabpanel"` while the tablist is `display: none`, so screen readers announce "tab panel" with no tabs. ARIA allows this. A fix would need a `useSyncExternalStore` matchMedia hook.
- Panel ids `builder-editor-panel` and `builder-preview-panel` are written in both files above.
- jsdom applies no CSS, so frame tests check visibility through class names. Scroll clamping, blur and refocus, and Paged.js measuring inside the hidden pane were not checked in a real browser at 390px.
- At 390px the rail (`w-19`) leaves about 314px for the editor. Preview scaling is a separate ticket.
- `tests/routes.test.ts` matches the builder sections whatever their attribute order. Keep the `aria-label`s "Editor" and "Preview" and their order.
- `npm run build` sometimes exits 1 on a Next.js "SecurityFatalError: upgrade Next.js" notice after writing `out/`. A retry passed. This comes from the installed Next.js version, not this branch.
