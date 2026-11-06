---
paths:
  - "**/*.css"
  - "app/**/*.tsx"
  - "components/**/*.tsx"
---

# Styling rules

Tailwind CSS v4 with CSS-first config: `app/globals.css` does `@import "tailwindcss";` and defines tokens in `@theme inline`. There is no `tailwind.config.js`; don't add one.

## General

- Use Tailwind utility classes first. Write custom CSS only for what utilities can't express (e.g. `@page`).
- Never add CSS-in-JS (styled-components, Emotion) or CSS Modules alongside Tailwind.
- Use inline `style` only for runtime-dynamic values (e.g. a user-picked accent colour as a CSS variable). Static styles go in classes.
- Define colours, fonts and spacing as tokens in `@theme` in `app/globals.css`, then use the generated utilities (`bg-background`, `font-sans`). No hard-coded hex values in components.
- If new `@theme` utilities are missing under `next dev`, even after a restart, delete `.next/dev/cache/turbopack`.
  Why: the persistent dev cache can keep serving CSS without the new tokens, while `next build` emits them, so a screenshot taken under dev shows wrong sizes or colours.

## Print and A4 preview

The live preview must match the exported PDF.

- Set the printed page in CSS: `@page { size: A4; margin: <mm>; }`.
- Size the preview page box as 210mm × 297mm. Use `mm` or `pt` for anything that affects printed layout, not `px` or `rem`.
- Hide editor chrome (forms, toolbars, buttons) when printing with the `print:hidden` variant or `@media print`.
- Put `break-inside: avoid` on resume sections and entries so they don't split across pages.
- Set `print-color-adjust: exact` on the resume root so backgrounds and accent colours print.
- Load resume fonts with `next/font` (see `nextjs.md`) and expose them as `@theme` font tokens, so print and screen use the same font files.
- In the resume template, don't style an element by its position in a `<section>` (`:first-child`, `section>…+&`). Key it on a marker such as the title's `data-section-title` (`[[data-section-title]+&]:mt-0`).
  Why: Paged.js continues a long section on the next page in a copy of the `<section>` without its title, so position-based selectors then match the wrong entry.
