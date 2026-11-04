---
ticket: 31d7skfbmvrsc2tg
branch: 31d7skfbmvrsc2tg-build-delete-dialog-ui-dummy-data
base: main
---

# Build the delete dialog UI with dummy data

## What changed

Adds a shared `ConfirmDialog` on a native `<dialog>`: icon tile, title, body, cancel on the left, `actions` on the right, with a dimmed, blurred backdrop. `BuilderDeleteDialog` fills it with the delete copy and its three buttons. Nothing mounts either component yet, so `builder-frame.tsx` still deletes through `window.confirm`.

## Why it's built this way

- `open` is synced to `showModal()`/`close()` in an effect instead of being passed as the attribute. Only `showModal()` gives the top layer and `::backdrop`, and it throws on a dialog already open non-modally.
- `deleteDialogBody` returns `{ before, name, after }`, with `name` null when blank, because the name renders bold and a flat string can't carry that.
- `dialogSecondaryAction` and `dialogDangerAction` are exported class strings, so "Start a blank resume" can reuse the button styles while `actions` stays a plain `ReactNode`.
- Follows the props-only design pattern of `builder-preview-toolbar.tsx`, with data and event types in `lib/builder-fixture.ts`.

## Key files

- `components/confirm-dialog.tsx`: the shared dialog and button classes
- `components/builder/builder-delete-dialog.tsx`: the delete content
- `lib/delete-dialog-body.ts`: the body text, name or "your resume"
- `app/globals.css`: `--danger-strong`, `--danger-hover`, `--text-dialog-body`, `--text-dialog-action`

## Watch out for

- Escape closes the native dialog without calling `onCancel`, so a parent's `open` stays true and setting it true again won't reopen. The wiring ticket must handle `cancel`/`close`. Chromium only honours `preventDefault()` on the first Escape, so the parent must set `open` to false on the first `onCancel`.
- `showModal()` focuses Cancel, which shows a focus ring the design lacks. Screenshots blur it; the code doesn't.
- The button class strings come from a `"use client"` module. `BuilderDeleteDialog` has no directive, so it must render from client code, which its function props already require. In a Server Component's graph those strings become client references.
- jsdom has no `showModal`/`close`, so tests stub them. The backdrop and modal behaviour are proven only by screenshots, and print hiding only by the `print:hidden` class.
- Known differences from the design: Delete's red is `#d34247`, not `#e5484d`, so its white label meets WCAG AA (4.53:1), and the icon tile's tint uses the same token; straight apostrophes (per the criteria); lucide's trash has two lines, the image three; trash icon `#f26b6b` against about `#f08a8a`; body, title and surface colours use near-match tokens; the "Export & delete" label is slightly lighter; buttons are 2-3 device px wider.
