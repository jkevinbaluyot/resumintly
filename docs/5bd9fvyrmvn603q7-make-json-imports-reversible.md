---
ticket: 5bd9fvyrmvn603q7
branch: 5bd9fvyrmvn603q7-make-json-imports-reversible
base: main
---

# Make JSON imports reversible

## What changed

A valid file chosen with Import JSON no longer replaces the resume straight away. It is held as `pendingImport` and the import dialog asks first: Cancel (or Escape) drops it, Replace saves the current resume to localStorage `resume:backup` and then calls `replaceResume`, and "Export & import" downloads the current resume first and only then does the same as Replace. After a replace, an "Undo import" toast shows for 10 seconds, its message in an always-rendered `role="status"` region and its button beside it (not inside, so it isn't read out with the message); Undo puts the previous resume back through `replaceResume`, so the store, preview and saved copy all follow.

## Why it's built this way

- The dialog mirrors the delete dialog (`builder-delete-dialog.tsx` on `ConfirmDialog`). Focus trapping comes from the native `showModal()`, and Escape is routed to Cancel by `ConfirmDialog`, which is unchanged and still shared with Delete and Start blank.
- Export & import reuses Export & delete's helper: `exportThenDelete` became `exportThen` in `lib/export-then.ts` (renamed in its own refactor commit). It uses `downloadValidResume`, and a failed export aborts, writes no backup and shows an error in the dialog, which stays open.
- Undo restores from an in-memory copy (`undoable.previous`), not from storage, so it still works when localStorage is blocked or full.
- The backup lives only as long as the Undo: it is deleted when the toast times out, when an edit, Start blank or Delete changes the imported resume (a `store.subscribe` in the frame; these also hide the toast, so Undo can't silently throw them away), when the builder unmounts or the page is left (`pagehide`: closing or reloading the tab) while the toast shows (e.g. More → Privacy), and after an Undo whose save worked.
- `replaceResume` saves right away and returns whether `storage.flush()` worked. Undo deletes the backup only when it did: otherwise the backup is the only saved copy of the restored resume, and it stays until the next import or Delete.
- The backup is written through the resume storage (`saveBackup`/`clearBackup` on `createResumeStorage`, reached with `useResumeStorage()`), so it uses the same Storage as the resume. A failed backup write doesn't change the save status.
- Replace flushes any pending edit, writes the backup, then saves the import. If that save fails while the backup was written, the backup may be what filled storage: it is dropped and the save retried, and the toast says no backup was kept. If the retry fails too, the backup wasn't the cause (storage blocked, or an unread value the storage won't overwrite), so it is written again and kept, and the toast says the import couldn't be saved (`importSaved` on `undoable`). The backup is never dropped when the pending edit couldn't be flushed first, as it is then the only saved copy of that edit. A failed save never overwrites the saved resume, so the previous one is still in the main key.
- When the backup can't be written, the import still goes ahead and the toast adds that the previous resume couldn't be backed up (`backupSaved` on `undoable`).
- An import made while the toast still shows keeps the first import's `previous`: Undo goes back to the resume from before the first import, and the 10 s restart.
- The 10 s stop while the pointer is over the toast or focus is in it (`onPauseChange`), and start again in full once neither is. A second import doesn't reset the pause, as the pointer may still be on the toast.
- Each import gets an `id`, passed to the toast as `importId` and used as the key of its message, so the live region's content is replaced and a second import with the same text is announced again.
- Delete (`clearResume`, via the storage's `removeItem`) also removes `resume:backup`, so deleting leaves nothing behind.
- The backup is written synchronously before the replace, because autosave is debounced 500 ms.
- Only the builder applies imports. The landing page's import button is still unwired and gets no dialog.

## Key files

- `components/builder/builder-frame.tsx`: `pendingImport`, `undoable`, `handleReplaceImport`, `handleExportAndImport`, `handleCancelImport`, `handleUndoImport`, `endUndo`, `UNDO_TOAST_MS`, `importButtonRef` (passed to `BuilderHeader`), `toastRef`.
- `components/builder/builder-import-dialog.tsx`, `components/builder/builder-undo-toast.tsx`.
- `lib/resume-storage.ts`: `saveBackup`, `clearBackup`, `flush` (returns whether the resume is saved), key `RESUME_BACKUP_KEY`.
- `lib/export-then.ts`: `exportThen`, `downloadValidResume`.

## Watch out for

- Nothing in the app reads `resume:backup`; it is a saved copy for the length of the Undo (or, after an Undo that couldn't be saved, until the next import or Delete). Only a crash during the toast leaves it behind, for a later "restore backup" ticket to use.
- A page restored from the back/forward cache after `pagehide` still shows the toast, and Undo works from memory, but the backup is gone.
- The test "Escape closes the import dialog like Cancel, and Replace can't then apply the dropped file" never clicks Replace.
- The editor pane still renders fixture data, so "restored in the editor" is proven through the store and the preview.
- `docs/0su6qg7umvrnc9rg-offer-export-delete-in-delete-dialog.md` still names `lib/export-then-delete.ts` and `exportThenDelete`; the code now uses `lib/export-then.ts` and `exportThen`.
