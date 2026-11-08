---
ticket: lthxzppfmvrnc8qo
branch: lthxzppfmvrnc8qo-confirm-deletion-on-landing-page
base: main
---

# Confirm the deletion on the landing page

## What changed

When the delete dialog's Delete runs, the builder leaves a one-time flag in `sessionStorage` and then goes to `/`. The landing page reads and clears that flag after hydration. If it was set, the page shows "Your resume was deleted from this browser." in a live region between the site header and `<main>`. A reload, a normal visit or blocked storage shows nothing. Dismiss hides the notice and moves focus to `<main>`.

## Why it's built this way

- The flag is a `sessionStorage` key, `resume:deleted-notice`, so it isn't a cookie or a query string (static site, no server). `lib/deleted-notice.ts` wraps every access in try/catch, following `getLocalStorage()` in `lib/resume-storage.ts`.
- `takeResumeDeleted()` returns false if the key can't be removed. Otherwise a flag that can't be cleared would show the notice on every visit.
- The flag is set after `clearResume()` and before `router.push("/")` in `builder-frame.tsx`. It stays out of `builder-delete-dialog.tsx` and `confirm-dialog.tsx`, whose guard test bans `sessionStorage`.
- The `role="status"` wrapper is always rendered, and empty in the prerendered HTML, so screen readers announce the text when it is inserted.
- The notice sits outside `<main>` (the user's choice), so the existing route checks on `<main>` text stay as they were.
- `<main>` on `/` has `tabIndex={-1}` and `outline-none`, so Dismiss can hand focus to it instead of leaving it on `<body>`.

## Key files

- `lib/deleted-notice.ts`: `markResumeDeleted` / `takeResumeDeleted`, which take an optional `Storage` for tests
- `components/landing/landing-deleted-notice.tsx`: the notice
- `components/builder/builder-frame.tsx`: sets the flag in `handleConfirmDelete`

## Watch out for

- `react-hooks/set-state-in-effect` is a lint error here. `useEffect(() => { if (take()) setShown(true) })` fails, and so does a `useEffectEvent` wrapper. The notice takes the flag in the effect and calls `setShown(true)` inside `queueMicrotask`.
- StrictMode runs the effect twice in dev, and the first run takes the flag. Only ever set the state to true, and don't cancel the deferred set in cleanup, or the notice disappears in dev. No test renders under `<StrictMode>`.
- Node and `components/test-dom.ts` have no `globalThis.sessionStorage`, so tests assign one and remove it in `finally`.
- The notice finds `<main>` with `document.querySelector("main")`. Only a comment ties it to `app/page.tsx`, and no build-output test checks the `tabindex="-1"`.
- The hero's `min-h-[calc(100svh-4rem)]` subtracts only the header, so the hero sits a little lower while the notice shows.
- Dismiss sits inside the `role="status"` region, so some screen readers may read its label with the announcement.
