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
- Focus goes to the card body's first field or collapsed entry's Expand button, in document order, counting only controls in the tab order. If there is neither, it goes to the body's first control. This keeps focus near the card's top instead of in a later open entry, and lands on a roving radio group's checked radio. A rail click must never land on a drag handle, where Space would start a drag.
- The rail marks a section current only once its card is found, so before hydration a click leaves the rail unchanged.

## Key files

- `components/builder/builder-frame.tsx`: active-section state, the Editor pane's `onFocus`, `jumpToSection`.
- `components/builder/section-rail.tsx`: presentational rail (unchanged).
- `components/builder/builder-section-list.tsx`: `data-section` on each item.

## Watch out for

- A new section card must carry `data-section` with a `SectionId`, or the rail can't track or jump to it.
- jsdom has no `scrollIntoView`: the rail-click tests stub it per click (`clickRail` in `builder-frame.test.ts`).
- Focus uses `preventScroll`. If the card's first entry is open and long, its first field is near the top, but a field lower in a long card can still sit below the visible area.
- Highlighting follows focus, so clicks that don't move focus (text, padding, and buttons in Safari, which doesn't focus a clicked button) don't update the rail.
- Scroll padding (`scroll-pt-6`) and real scroll position have only been checked in jsdom, not in a browser.
