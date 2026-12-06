---
paths:
  - "app/**/*.tsx"
  - "components/**/*.tsx"
---

# React component rules

Route-file placement, metadata, fonts, links and images are covered in `nextjs.md`.

## Server vs client

- Components are Server Components by default. Keep them that way unless they need state, effects, event handlers or browser APIs.
- Put `"use client"` on the smallest leaf that needs it, not on a page or layout. Everything it imports becomes client code.
- Use browser-only libraries (Paged.js, dnd-kit, `localStorage`, `window`) only inside client components.
- For libraries that crash during prerender, load them with `dynamic(() => import("..."), { ssr: false })`. This is only allowed inside a client component (`node_modules/next/dist/docs/01-app/02-guides/lazy-loading.md`).
- Lazy-load heavy client libraries (Paged.js, PDF export) with `next/dynamic` or `import()` on demand, so the editor's first load stays small.

## Hydration

- Never read `window`, `localStorage`, `Date.now()` or `Math.random()` during render. The prerendered HTML will not match the client.
- Gate UI that depends on persisted data on the store's hydrated flag (see `state-and-data.md`); render a placeholder until it is true.

## Hooks

- Call hooks only at the top level of a component or custom hook, never in conditions, loops or after an early return.
- List every value an effect reads in its dependency array. Do not silence `react-hooks/exhaustive-deps`.
- Do not use effects to derive state from props or other state; compute it during render.
- Key a builder editor that keeps local draft state on the store's `replacements` (as `builder-frame.tsx` does for Education, Experience and References), so an import, undone import or start blank resets the draft.
  Why: otherwise a stale draft and its error stay on screen over the newly loaded resume.

## Accessibility

- Every form input has a visible `<label>` (or `aria-label` when there is no visible text).
- Use semantic elements (`<button>`, `<nav>`, `<main>`, `<section>`, headings in order), not clickable `<div>`s.
- Everything is reachable and usable by keyboard, including drag-and-drop reordering (dnd-kit keyboard sensor).
- Every meaningful image has `alt` text; decorative ones get `alt=""`.

## Files and exports

- One component per file. Named vs default exports: see `typescript.md` ("Imports and exports").
- Group components that belong to one screen or area in a folder under `components/`: `components/builder/` for the builder screen, `components/site/` for the site header and footer. Keep the area prefix in the file name (`builder/builder-header.tsx`) so names stay unique and greppable.
- Components used across areas (`resume-store-provider.tsx`, `storage-notice.tsx`) stay at the top of `components/`.
- A new component used only by one area's components goes in that area's folder.
