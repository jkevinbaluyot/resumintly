---
ticket: gp07ngm7mvn617d0
branch: gp07ngm7mvn617d0-toggle-section-visibility
base: main
---

# Toggle section visibility

## What changed

The show/hide switch on the Summary, Education, Experience, Skills and References cards now sets that section's `visible` in the store, so the section leaves or returns to the preview and the setting is autosaved. A hidden section's card content is dimmed (`opacity-60`) but stays fully editable. The Header card still has no switch.

## Why it's built this way

- Follows the References mode wiring: each builder container passes the existing store action straight to the card handler, `onToggleVisible={(next) => setSectionVisible("<key>", next)}`, read through its own narrow selector.
- The store action (`setSectionVisible`, limited to `ToggleableSectionKey` so the header can't be hidden) and the preview's `visible` filter (`lib/resume-sections.ts`) already existed. This branch only wires the handlers and adds tests.
- The dim class is set inside `SectionCard` from its `visible` prop, not in the builder containers, so the wired cards still render the same markup as the design cards. Only the card body is dimmed: the title row and the switch stay full strength so the section can be turned back on.
- It dims rather than disabling: no `disabled`, `inert` or `aria-disabled`, because the ticket keeps hidden sections editable. `opacity-60` was chosen over the `opacity-50` used for disabled buttons, to keep text more legible.

## Key files

- `components/editor/editor-section-card.tsx`: the dim class on the card body.
- `components/builder/builder-*-editor.tsx`: the five containers wiring `onToggleVisible`.
- `components/builder/builder-frame.test.ts`: per-section toggle tests (preview, store, autosave, keyboard and name) and the hidden-but-editable test.

## Watch out for

- `opacity-60` lowers the contrast of text that can still be edited. Placeholder or muted text may fall below WCAG AA. It hasn't been checked in a browser.
- The tests look for the class name `opacity-60`, so changing the dim style means updating them.
- jsdom doesn't turn Enter or Space into a click. The keyboard test checks the switch is a focusable native `type="button"` and toggles it with `click()`.
- `onMoveSection` is still a no-op in every container (Reorder the middle sections).
