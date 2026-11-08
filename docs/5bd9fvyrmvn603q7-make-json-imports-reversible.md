---
ticket: 5bd9fvyrmvn603q7
branch: 5bd9fvyrmvn603q7-make-json-imports-reversible
base: main
---

# Make JSON imports reversible

## What changed

A valid file chosen with Import JSON no longer replaces the resume straight away. It is held as `pendingImport` and the import dialog asks first: Cancel (or Escape) drops it, Replace saves the current resume to localStorage `resume:backup` and then calls `replaceResume`, and "Export & import" downloads the current resume first and only then does the same as Replace. After a replace, an "Undo import" toast shows for 10 seconds in an always-rendered `role="status"` region; Undo puts the previous resume back through `replaceResume`, so the store, preview and saved copy all follow.

## Why it's built this way

- The dialog mirrors the delete dialog (`builder-delete-dialog.tsx` on `ConfirmDialog`). Focus trapping comes from the native `showModal()`, and Escape is routed to Cancel by `ConfirmDialog`, which is unchanged and still shared with Delete and Start blank.
- Export & import reuses Export & delete's helper: `exportThenDelete` became `exportThen` in `lib/export-then.ts` (renamed in its own refactor commit). It uses `downloadValidResume`, and a failed export aborts, writes no backup and shows an error in the dialog, which stays open.
- Undo restores from an in-memory copy (`replacedResume`), not from storage, so it still works when localStorage is blocked or full. After an Undo the backup is cleared, since it now equals the current resume.
- `replaceResume` saves right away (`storage.flush()`, like `startBlank`), so the restored resume is written before Undo clears the backup. Waiting for the 500 ms autosave let a crash in that window lose the original resume.
- When `saveResumeBackup` fails, the import still goes ahead and the toast adds that the previous resume couldn't be backed up (`backupSaved` prop on `BuilderUndoToast`).
- There is one backup slot; a second import overwrites it and restarts the 10 s timer.
- Delete (`clearResume`, via the storage's `removeItem`) also removes `resume:backup`, so deleting leaves nothing behind. Start blank keeps it.
- The backup is written synchronously before the replace, because autosave is debounced 500 ms.
- Only the builder applies imports. The landing page's import button is still unwired and gets no dialog.

## Key files

- `components/builder/builder-frame.tsx`: `pendingImport`, `replacedResume`, `handleReplaceImport`, `handleExportAndImport`, `handleCancelImport`, `handleUndoImport`, `UNDO_TOAST_MS`, `focusImportButton`.
- `components/builder/builder-import-dialog.tsx`, `components/builder/builder-undo-toast.tsx`.
- `lib/resume-backup.ts`: `saveResumeBackup`, `readResumeBackup`, `clearResumeBackup`; key `RESUME_BACKUP_KEY` in `lib/resume-storage.ts`.
- `lib/export-then.ts`: `exportThen`, `downloadValidResume`.

## Watch out for

- `resume:backup` is effectively write-only: nothing in the app reads it (`readResumeBackup` has no production caller), so after the 10 s or a reload it can't be restored from the UI. A later ticket that wants a "restore backup" option can use it.
- Undo drops any edits made to the imported resume within the 10 s, and after Start blank it brings back the resume from before the import.
- `focusImportButton` finds the Import JSON button by its visible text; renaming the label breaks focus return (the tests would catch it).
- The test "Escape closes the import dialog like Cancel, and Replace can't then apply the dropped file" never clicks Replace.
- The editor pane still renders fixture data, so "restored in the editor" is proven through the store and the preview.
- `docs/0su6qg7umvrnc9rg-offer-export-delete-in-delete-dialog.md` still names `lib/export-then-delete.ts` and `exportThenDelete`; the code now uses `lib/export-then.ts` and `exportThen`.
