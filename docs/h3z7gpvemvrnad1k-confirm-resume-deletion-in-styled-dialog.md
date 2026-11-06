---
ticket: h3z7gpvemvrnad1k
branch: h3z7gpvemvrnad1k-confirm-resume-deletion-in-styled-dialog
base: main
---

# Confirm resume deletion in a styled dialog

## What changed

The builder's Delete button now opens `BuilderDeleteDialog` instead of `window.confirm`. Cancel and Escape close it and leave the resume alone. Delete calls `clearResume()` and then `router.push("/")`. "Export & delete" is rendered but disabled until its own ticket wires it.

## Why it's built this way

- The dialog's state lives in `builder-frame.tsx`, which already owned the delete handler. The ticket named `components/clear-resume-button.tsx`, but that file doesn't exist.
- `ConfirmDialog` handles the native `cancel` event (Escape). It calls `preventDefault()` and then `onCancel`, so the parent's `open` state is always what closes the dialog. Without this, Escape closed the dialog while `open` stayed true, and Delete couldn't open it again.
- The inert page, the focus trap and focus returning to the Delete button all come from native `showModal()`/`close()`. There is no manual focus code, by the user's choice. These were checked in headless Chromium, because jsdom can't show them.
- After Delete, `resume` holds the empty resume rather than being absent, and `resume:recovery` is removed. That is `clearResume()`'s existing design, kept on purpose so that a reload opens a blank resume, not the example.
- `exportAndDeleteDisabled` is a UI flag on `BuilderDeleteDialogProps`, not part of the fixture's data or event types. The disabled look lives in the shared `dialogSecondaryAction`, so Cancel and Export & delete still share one class string.

## Key files

- `components/builder/builder-frame.tsx`: opens the dialog, confirms the delete, navigates
- `components/confirm-dialog.tsx`: the Escape (`cancel`) handling
- `components/builder/builder-frame.test.ts`: fake App Router context, `showModal`/`close` stubs and the `clickHeaderDelete` and `pressEscape` helpers

## Watch out for

- Components that call `useRouter` need a router in tests. `builder-frame.test.ts` wraps the tree in `AppRouterContext.Provider`, imported from Next's internal `next/dist/shared/lib/app-router-context.shared-runtime.js`; a Next.js upgrade may move it. This Next version's router type also requires `bfcacheId`. `test-dom.ts` rewrites `next/navigation` to `next/navigation.js`.
- `useRouter()` returns a copy of the router from context, so mock `push` before rendering.
- In Chromium, Tab inside the modal cycles through the dialog's buttons and the document itself (the browser's own controls), never the page behind it.
- The Delete button isn't gated on store hydration. A click before the saved resume loads names the example's owner. This was already true of the old `confirm` path.
- Clicking the dialog's Delete twice quickly runs `clearResume()` and `push("/")` twice. That's harmless, but not idempotent.
