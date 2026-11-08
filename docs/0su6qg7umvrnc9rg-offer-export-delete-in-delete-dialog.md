---
ticket: 0su6qg7umvrnc9rg
branch: 0su6qg7umvrnc9rg-offer-export-delete-in-delete-dialog
base: main
---

# Offer Export & delete in the delete dialog

## What changed

The delete dialog's Export & delete button now downloads the resume as JSON (named as Export JSON names it), then runs `clearResume()` and goes to `/`. If the export fails, nothing is deleted, the dialog stays open and an alert inside it says "Couldn't export your resume, so it wasn't deleted. Try again." The button is disabled until the saved resume has been read back.

## Why it's built this way

- The order lives in `exportThenDelete(exportStep, deleteStep)` in `lib/`, as the ticket asked, so it is tested with `node:test`. It runs the delete only if the export didn't throw.
- Export & delete checks the resume with `ResumeSchema.safeParse` before downloading (`downloadValidResume`). A resume that fails counts as a failed export, so it is never deleted in exchange for a file that can't be imported back. `downloadResume` is unchanged, so Export JSON still downloads without checking.
- The button is disabled until hydration. Before that, the store holds the example resume, and exporting it, then deleting, would lose the user's real resume.
- The error is a `<p role="alert">` that `ConfirmDialog` renders between the body and the buttons, only when its new `error` prop is set. It isn't part of `children`, because the body is a `<p>` that `aria-describedby` points at. `BuilderDeleteDialog` passes it through as a UI prop, like `exportAndDeleteDisabled`, so its import whitelist test still holds.
- The error clears when the dialog opens and on Cancel or Escape.

## Key files

- `lib/export-then-delete.ts`: `exportThenDelete`, `downloadValidResume`
- `components/builder/builder-frame.tsx`: `handleExportAndDelete`, `handleCancelDelete`
- `components/confirm-dialog.tsx`: the optional `error` alert

## Watch out for

- The `try` in `handleExportAndDelete` also wraps the delete step. If `clearResume()` or `router.push` ever threw, the dialog would wrongly say nothing was deleted. Neither throws today: `clearResume()`'s storage calls catch their own errors.
- Nothing guards a fast second click before navigation lands. It would export the now-empty resume and download a second, empty file. The plain Delete button has the same double-run.
- Export JSON and Export & delete differ on a resume that fails the schema: the first downloads it, the second refuses and shows the error.
- Not checked in a real browser yet. jsdom tests cover the download, the order, and the error path.
