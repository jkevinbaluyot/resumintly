---
ticket: e6uyrwtzmx5kq2m2
branch: e6uyrwtzmx5kq2m2-make-sidebar-builder-be-functional
base: main
---

# Make the Sidebar builder be functional

## What changed

The builder's section rail now follows the editor. The card that holds focus is marked as the current section, visually and with `aria-current`, and Header is current when the builder opens. Clicking a rail item switches to the Edit tab (below lg), scrolls the card into view and moves focus into its body.

## Why it's built this way

- "Highlighted" means the focused card, not the card scrolled into view. The user chose this over scroll-spy, which would need an `IntersectionObserver` that jsdom lacks.
- The active section is frame-owned `useState` in `builder-frame.tsx`, following the Edit/Preview tab wiring. It isn't in the store, because it is UI state that shouldn't persist.
- Each card carries `data-section="<SectionId>"`. The `<li>` items in the section list carry it, and Header, References and Style use `display: contents` wrappers so the layout doesn't change. The frame finds a card by this attribute when it's needed, because cards can be reordered, remount, and don't exist until the store hydrates.
- `jumpToSection` doesn't call `selectTab`, because `selectTab` would put focus back on the last focused field. It switches the tab with `flushSync` instead.
- Focus goes to the first field in the card body. If there is none, it goes to the first `button[aria-expanded]` (a collapsed entry), then to the first button that isn't a sortable handle. A rail click must never land on a drag handle, where Space would start a drag.

## Key files

- `components/builder/builder-frame.tsx`: active-section state, the Editor pane's `onFocus`, `jumpToSection`.
- `components/builder/section-rail.tsx`: presentational rail (unchanged).
- `components/builder/builder-section-list.tsx`: `data-section` on each item.

## Watch out for

- A new section card must carry `data-section` with a `SectionId`, or the rail can't track or jump to it.
- jsdom has no `scrollIntoView`: the rail-click tests stub it per click (`clickRail` in `builder-frame.test.ts`).
- Open: with References set to "available on request", a rail click focuses an unchecked roving radio (`tabIndex=-1`) instead of the checked one.
- Open: focus uses `preventScroll`, so in a card with a long open entry the focused field can sit below the visible area.
- Open: a rail click before the store hydrates marks the section current but can't scroll or focus, because the card isn't rendered yet.
- Scroll padding (`scroll-pt-6`) and real scroll position have only been checked in jsdom, not in a browser.
