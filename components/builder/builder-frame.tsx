"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties } from "react";
import { BuilderDeleteDialog } from "@/components/builder/builder-delete-dialog";
import { BuilderHeader } from "@/components/builder/builder-header";
import { BuilderImportDialog } from "@/components/builder/builder-import-dialog";
import { BuilderPreview } from "@/components/builder/builder-preview";
import { BuilderPreviewToolbar } from "@/components/builder/builder-preview-toolbar";
import { BuilderStartBlankDialog } from "@/components/builder/builder-start-blank-dialog";
import { BuilderUndoToast } from "@/components/builder/builder-undo-toast";
import { SectionRail } from "@/components/builder/section-rail";
import { useBuilderPrintTitle } from "@/components/builder/use-builder-print-title";
import { HeaderEditorCard } from "@/components/editor/editor-header-card";
import { useResumeStore, useResumeStoreApi, useResumeStoreHydrated, useStorageStatus } from "@/components/resume-store-provider";
import { builderFrameFixture, previewToolbarFixture } from "@/lib/builder-fixture";
import { markResumeDeleted } from "@/lib/deleted-notice";
import { headerEditorFixture } from "@/lib/editor-fixture";
import { downloadValidResume, exportThen } from "@/lib/export-then";
import { downloadResume } from "@/lib/resume-export";
import { clearResumeBackup, saveResumeBackup } from "@/lib/resume-backup";
import { readResumeFile } from "@/lib/resume-import";
import type { Resume } from "@/lib/resume-schema";
import { saveStatus } from "@/lib/save-status";

// How long the Undo import toast stays, and so how long an import can be undone.
const UNDO_TOAST_MS = 10_000;

// No-op until later tickets wire each action.
const noop = () => {};

/** The builder's frame: section rail, then the editor and preview panes, each scrolling on its own. */
export function BuilderFrame() {
  const data = builderFrameFixture;
  const toolbar = previewToolbarFixture;
  const store = useResumeStoreApi();
  const clearResume = useResumeStore((state) => state.clearResume);
  const startBlank = useResumeStore((state) => state.startBlank);
  const replaceResume = useResumeStore((state) => state.replaceResume);
  const fullName = useResumeStore((state) => state.resume.header.fullName);
  const storageStatus = useStorageStatus();
  const hydrated = useResumeStoreHydrated();
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  // Set once the resume is deleted, so a second click before the page is left can't delete again
  // or export the now-empty resume.
  const leavingRef = useRef(false);
  // Why Export & delete last failed, shown in the delete dialog until it is closed.
  const [exportError, setExportError] = useState<string | undefined>(undefined);
  // Why Export & import last failed, shown in the import dialog until it is closed.
  const [importExportError, setImportExportError] = useState<string | undefined>(undefined);
  const [startBlankOpen, setStartBlankOpen] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const startBlankWasOpen = useRef(false);
  // One page until the preview is first split into pages, as in the prerendered HTML. Undefined
  // once a split fails, as the unsplit resume may run to any number of pages.
  const [pageCount, setPageCount] = useState<number | undefined>(1);
  const [importError, setImportError] = useState<string | null>(null);
  const importInput = useRef<HTMLInputElement>(null);
  // The validated resume from the chosen file, held while the import dialog asks what to do with it.
  const [pendingImport, setPendingImport] = useState<Resume | null>(null);
  const importWasOpen = useRef(false);
  // The resume the last import replaced, kept in memory so Undo works even if storage is blocked.
  // Set while the Undo import toast shows; null once it has gone.
  const [replacedResume, setReplacedResume] = useState<Resume | null>(null);
  // Whether the last import's backup was written to localStorage. When it wasn't, the toast says so.
  const [backupSaved, setBackupSaved] = useState(true);
  useBuilderPrintTitle();

  /** Puts focus on the header's Import JSON button. */
  function focusImportButton() {
    const buttons = frameRef.current?.querySelectorAll<HTMLElement>("header button") ?? [];
    [...buttons].find((button) => button.textContent?.trim() === "Import JSON")?.focus();
  }

  // Hides the toast after 10 s. A new import sets a new object, which restarts the timer. If focus is
  // in the toast as it goes, it moves to Import JSON rather than falling to the page.
  useEffect(() => {
    if (!replacedResume) return;
    const timer = setTimeout(() => {
      if (frameRef.current?.querySelector('[role="status"]')?.contains(document.activeElement)) {
        focusImportButton();
      }
      setReplacedResume(null);
    }, UNDO_TOAST_MS);
    return () => clearTimeout(timer);
  }, [replacedResume]);

  // close() hands focus back to the Start blank item that opened the dialog, but its menu is hidden by
  // then, so focus would fall to the page. Once the dialog has closed (the dialog's own effect runs
  // first), move it to the More button that opens the menu.
  useEffect(() => {
    if (startBlankOpen) {
      startBlankWasOpen.current = true;
    } else if (startBlankWasOpen.current) {
      startBlankWasOpen.current = false;
      frameRef.current?.querySelector<HTMLElement>("header button[popovertarget]:not([popovertargetaction])")?.focus();
    }
  }, [startBlankOpen]);

  // The file picker took focus from the Import JSON button, so close() has nowhere to hand it back to.
  // Once the dialog has closed (the dialog's own effect runs first), put it back on that button.
  const importOpen = pendingImport !== null;
  useEffect(() => {
    if (importOpen) {
      importWasOpen.current = true;
    } else if (importWasOpen.current) {
      importWasOpen.current = false;
      focusImportButton();
    }
  }, [importOpen]);

  /** Asks before the resume is deleted. */
  function handleDelete() {
    setExportError(undefined);
    setDeleteOpen(true);
  }

  /** Deletes the resume from this browser, then goes to the landing page, which says so. Runs once. */
  function handleConfirmDelete() {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setDeleteOpen(false);
    clearResume();
    markResumeDeleted();
    router.push("/");
  }

  /** Replaces the resume with a blank one, keeping its accent colour, and stays in the builder. */
  function handleConfirmStartBlank() {
    startBlank();
    setStartBlankOpen(false);
  }

  /**
   * Downloads the resume as last edited, whether or not the autosave has run. Does nothing until
   * the saved resume is read back, as the store still holds the example resume until then.
   */
  function handleExportJson() {
    if (store.persist.hasHydrated()) {
      downloadResume(store.getState().resume);
    }
  }

  /**
   * Downloads the resume as JSON, then deletes it and goes to the landing page. Does nothing until
   * the saved resume is read back, so the example resume is never exported in its place.
   */
  function handleExportAndDelete() {
    if (leavingRef.current || !store.persist.hasHydrated()) return;
    if (!exportThen(() => downloadValidResume(store.getState().resume), handleConfirmDelete)) {
      // Nothing was deleted; the dialog stays open, saying so.
      setExportError("Couldn't export your resume, so it wasn't deleted. Try again.");
    }
  }

  /** Closes the delete dialog. Any error is dropped when it next opens. */
  function handleCancelDelete() {
    setDeleteOpen(false);
  }

  /** Opens the file picker for a resume file. */
  function handleImportJson() {
    importInput.current?.click();
  }

  /**
   * Reads the chosen file and, if it is a valid resume, asks what to do with it. Does nothing until
   * the saved resume is read back, as that read would overwrite the import, and drops the file if
   * the resume is deleted before it is read.
   */
  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    // Cleared so that choosing the same file again still fires a change.
    input.value = "";
    if (!file || !store.persist.hasHydrated()) return;
    setImportError(null);
    const result = await readResumeFile(file);
    // The resume was deleted while the file was read: importing it now would save it again.
    if (leavingRef.current) return;
    if (result.ok) {
      setImportExportError(undefined);
      setPendingImport(result.resume);
    } else {
      setImportError(result.error);
    }
  }

  /**
   * Backs up the resume (synchronously, as the autosave is debounced), replaces it with the pending
   * import and shows the Undo import toast.
   */
  function handleReplaceImport() {
    if (leavingRef.current || !pendingImport) return;
    const previous = store.getState().resume;
    setBackupSaved(saveResumeBackup(previous));
    setReplacedResume(previous);
    replaceResume(pendingImport);
    setPendingImport(null);
  }

  /**
   * Downloads the current resume as JSON, then replaces it like Replace (backup and Undo included).
   * If the export fails nothing changes and the dialog stays open, saying so.
   */
  function handleExportAndImport() {
    if (leavingRef.current || !pendingImport || !store.persist.hasHydrated()) return;
    if (!exportThen(() => downloadValidResume(store.getState().resume), handleReplaceImport)) {
      setImportExportError("Couldn't export your resume, so the file wasn't imported. Try again.");
    }
  }

  /** Drops the pending import and leaves the resume as it was. */
  function handleCancelImport() {
    setPendingImport(null);
  }

  /**
   * Puts back the resume the import replaced, from the in-memory copy so it works with blocked storage.
   * replaceResume saves it right away, and only then is the backup cleared, as it now equals the resume.
   * The toast goes, so focus moves to Import JSON.
   */
  function handleUndoImport() {
    if (leavingRef.current || !replacedResume) return;
    replaceResume(replacedResume);
    clearResumeBackup();
    focusImportButton();
    setReplacedResume(null);
  }

  /** Opens the browser's print dialog, where the resume can be saved as a PDF. */
  function handleExportPdf() {
    window.print();
  }

  return (
    <div ref={frameRef} className="flex min-h-0 flex-1 flex-col print:block">
      <BuilderHeader
        appName={data.appName}
        saveStatus={saveStatus(storageStatus)}
        importError={importError}
        onDelete={handleDelete}
        onImportJson={handleImportJson}
        onExportJson={handleExportJson}
        onExportPdf={handleExportPdf}
        onStartBlank={() => setStartBlankOpen(true)}
      />
      <div className="flex min-h-0 flex-1 print:block">
        <SectionRail activeSection={data.activeSection} onSelectSection={noop} />
        <main className="flex min-h-0 min-w-0 flex-1 print:block">
          <section
            aria-label="Editor"
            className="w-150 shrink-0 overflow-y-auto border-r border-border bg-dot-grid p-6 print:hidden"
          >
            <h1 className="sr-only">Resume editor</h1>
            <HeaderEditorCard
              header={headerEditorFixture}
              onFieldChange={noop}
              onLinkChange={noop}
              onAddLink={noop}
              onRemoveLink={noop}
              onMoveLink={noop}
            />
          </section>
          <section aria-label="Preview" className="min-w-0 flex-1 overflow-y-auto bg-dot-grid print:overflow-visible print:bg-none">
            {/* Safe centring: a sheet wider than the pane overflows to the right, where it can be scrolled to. */}
            <div
              className="flex flex-col items-center-safe gap-3 px-6 pt-4 pb-10 print:block print:p-0"
              style={{ "--preview-zoom": toolbar.zoom / 100 } as CSSProperties}
            >
              {/* As wide as the zoomed sheet, so it lines up with the sheet's edges, but never wider
                  than the pane, so the zoom controls stay in view when the sheet overflows. */}
              <div className="w-[calc(210mm*var(--preview-zoom))] max-w-full print:hidden">
                <BuilderPreviewToolbar {...toolbar} pageCount={pageCount} onZoomIn={noop} onZoomOut={noop} />
              </div>
              {/* The sheet is scaled by the toolbar's zoom, and prints at full size. */}
              <div className="[zoom:var(--preview-zoom)] print:[zoom:1]">
                <BuilderPreview onPageCountChange={setPageCount} />
              </div>
            </div>
          </section>
        </main>
      </div>
      <input
        ref={importInput}
        type="file"
        accept=".json,application/json"
        aria-label="Import JSON file"
        className="hidden"
        onChange={handleImportFile}
      />
      <BuilderDeleteDialog
        open={deleteOpen}
        fullName={fullName}
        onCancel={handleCancelDelete}
        onExportAndDelete={handleExportAndDelete}
        exportAndDeleteDisabled={!hydrated}
        error={exportError}
        onDelete={handleConfirmDelete}
      />
      <BuilderImportDialog
        open={importOpen}
        onCancel={handleCancelImport}
        onExportAndImport={handleExportAndImport}
        onReplace={handleReplaceImport}
        error={importExportError}
      />
      <BuilderUndoToast shown={replacedResume !== null} backupSaved={backupSaved} onUndo={handleUndoImport} />
      <BuilderStartBlankDialog
        open={startBlankOpen}
        onCancel={() => setStartBlankOpen(false)}
        onConfirm={handleConfirmStartBlank}
      />
    </div>
  );
}
