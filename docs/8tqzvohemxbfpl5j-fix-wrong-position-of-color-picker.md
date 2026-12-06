---
ticket: 8tqzvohemxbfpl5j
branch: 8tqzvohemxbfpl5j-fix-wrong-position-of-color-picker
base: main
---

# Fix the wrong position of color picker

## What changed

The Custom swatch in the Style · Accent colour card now opens the browser's native colour picker just below the swatch. Before, with the Editor pane scrolled down, Chrome drew the popup at the viewport's top-left corner.

## Why it's built this way

The native picker opens at its `<input type="color">`. That input is `sr-only` (absolutely positioned) and sits outside the card, because a test requires the wired card's markup to equal the fixture card's. With no positioned ancestor nearer than the Editor pane (a scrolling flex column), the input sat at the top of the pane's content, off-screen once the pane was scrolled.

The card and the input are now wrapped in a `relative` div. Before `showPicker()`/`click()`, the Custom click handler sets the input's `left`/`top` from the Custom swatch's `offsetLeft` and `offsetTop + offsetHeight`. A CSS-only wrapper was rejected: it puts the picker at the card's bottom-left, about 250px from the swatch. The card's markup and the `onCustom: () => void` prop type are unchanged.

## Key files

- `components/builder/builder-accent-color-editor.tsx`: the wrapper and the positioning in `onCustom`.
- `components/builder/builder-frame.test.ts`: "Custom opens the colour picker just below the Custom swatch…" (offsets stubbed, since jsdom does no layout).

## Watch out for

- The Custom swatch is found as the last `button[aria-pressed]` in the wrapper. Adding a pressed toggle after it in the card would pick the wrong element.
- `offsetLeft`/`offsetTop` are measured from the swatch's nearest positioned ancestor. That is the wrapper only while nothing inside the card is positioned. If the card gains a `relative` element, switch to `getBoundingClientRect()` of the swatch minus the wrapper's.
- Placement was not checked in a real browser. Firefox on Linux opens a separate GTK dialog regardless of where the input is.
