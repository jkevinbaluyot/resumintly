---
ticket: 0su6qg7umvrnc9rg
branch: 0su6qg7umvrnc9rg-offer-export-delete-in-delete-dialog
base: main
---

# Offer Export & delete in the delete dialog

## What changed

The delete dialog's Export & delete button now downloads the resume as JSON (named as Export JSON names it), then runs `clearResume()` and goes to `/`. If the export fails, nothing is deleted, the dialog stays open and an alert inside it says "Couldn't export your resume, so it wasn't deleted. Try again." The button is disabled until the saved resume has been read back.

## Why it's built this way

- The order lives in `exportThenDelete(exportStep, deleteStep)` in `lib/` (since renamed `exportThen(exportStep, thenStep)` in `lib/export-then.ts`, and shared with Export & import), as the ticket asked, so it is tested with `node:test`. It catches only the export: it returns `false` and deletes nothing when the export throws, and lets a throw from the delete step through, as the download has already started by then.
- Export & delete checks the resume with `ResumeSchema.safeParse` before downloading (`downloadValidResume`). A resume that fails counts as a failed export, so it is never deleted in exchange for a file that can't be imported back. `downloadResume` is unchanged, so Export JSON still downloads without checking.
- The button is disabled until hydration, and the handler also checks `hasHydrated()` itself. Before that, the store holds the example resume, and exporting it, then deleting, would lose the user's real resume.
- Both dialog actions run once (`leavingRef`) and close the dialog. `router.push` doesn't unmount the builder at once, so a quick second click used to download the now-empty resume and go to `/` again.
- The error is a `<p role="alert">` that `ConfirmDialog` renders between the body and the buttons, only when its new `error` prop is set. It isn't part of `children`, because the body is a `<p>` that `aria-describedby` points at. `BuilderDeleteDialog` passes it through as a UI prop, like `exportAndDeleteDisabled`, so its import whitelist test still holds.
- The error clears when the dialog opens, which covers every way of closing it. `ConfirmDialog`'s `error` is a `string`, so a falsy node such as `0` can't render.

## Key files

- `lib/export-then.ts`: `exportThen`, `downloadValidResume`
- `components/builder/builder-frame.tsx`: `handleExportAndDelete`, `handleConfirmDelete`
- `components/confirm-dialog.tsx`: the optional `error` alert

## Watch out for

- Export JSON and Export & delete differ on a resume that fails the schema: the first downloads it, the second refuses and shows the error.
- The browser doesn't report whether the user saved the file or cancelled a save prompt, so the delete runs once the download has started.
- Not checked in a real browser yet. jsdom tests cover the download, the order, and the error path.
