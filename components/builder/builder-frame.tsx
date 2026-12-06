"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { BuilderAccentColorEditor } from "@/components/builder/builder-accent-color-editor";
import { BuilderDeleteDialog } from "@/components/builder/builder-delete-dialog";
import { BuilderHeader } from "@/components/builder/builder-header";
import { BuilderHeaderEditor } from "@/components/builder/builder-header-editor";
import { BuilderImportDialog } from "@/components/builder/builder-import-dialog";
import { BuilderPreview } from "@/components/builder/builder-preview";
import { BuilderPreviewToolbar } from "@/components/builder/builder-preview-toolbar";
import { BuilderReferencesEditor } from "@/components/builder/builder-references-editor";
import { BuilderSectionList } from "@/components/builder/builder-section-list";
import { BuilderStartBlankDialog } from "@/components/builder/builder-start-blank-dialog";
import { BuilderTabs, builderPanelIds, type BuilderTab } from "@/components/builder/builder-tabs";
import { BuilderUndoToast } from "@/components/builder/builder-undo-toast";
import { SectionRail } from "@/components/builder/section-rail";
import { useBuilderPreviewZoom } from "@/components/builder/use-builder-preview-zoom";
import { useBuilderPrintTitle } from "@/components/builder/use-builder-print-title";
import {
  useResumeStorage,
  useResumeStore,
  useResumeStoreApi,
  useResumeStoreHydrated,
  useStorageStatus,
} from "@/components/resume-store-provider";
import { useResumeFilePicker } from "@/components/use-resume-file-picker";
import { SECTION_IDS, builderFrameFixture, previewToolbarFixture, type SectionId } from "@/lib/builder-fixture";
import { markResumeDeleted } from "@/lib/deleted-notice";
import { downloadValidResume, exportThen } from "@/lib/export-then";
import { noop } from "@/lib/noop";
import { downloadResume } from "@/lib/resume-export";
import { takeImport } from "@/lib/resume-handoff";
import type { ImportResult } from "@/lib/resume-import";
import type { Resume } from "@/lib/resume-schema";
import { saveStatus } from "@/lib/save-status";

// How long the Undo import toast stays, and so how long an import can be undone.
const UNDO_TOAST_MS = 10_000;

/** An import that can still be undone, while the Undo import toast shows. */
type UndoableImport = {
  /** The resume from before the import, kept in memory so Undo works even if storage is blocked. */
  previous: Resume;
  /** The imported resume. Once the store holds anything else, the import can no longer be undone. */
  imported: Resume;
  /** Whether `previous` was written to localStorage. When it wasn't, the toast says so. */
  backupSaved: boolean;
  /** Whether `imported` was saved to localStorage. When it wasn't, the toast says so. */
  importSaved: boolean;
  /** Counts imports, so the toast's message is announced again for an import made while it shows. */
  id: number;
};

// Below the lg breakpoint, the pane of the tab not selected is hidden but still laid out (never
// display: none, so Paged.js can measure the preview), out of the flow under the selected one.
const inactivePane = "max-lg:invisible max-lg:absolute max-lg:inset-0";

/**
 * The builder's frame: section rail, then the editor and preview panes, each scrolling on its own.
 * Below the lg breakpoint, Edit and Preview tabs show one pane at a time.
 */
export function BuilderFrame() {
  const data = builderFrameFixture;
  const toolbar = previewToolbarFixture;
  const store = useResumeStoreApi();
  const storage = useResumeStorage();
  const clearResume = useResumeStore((state) => state.clearResume);
  const startBlank = useResumeStore((state) => state.startBlank);
  const replaceResume = useResumeStore((state) => state.replaceResume);
  const replacements = useResumeStore((state) => state.replacements);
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
  const importPicker = useResumeFilePicker({ onRead: handleImportRead, canRead: () => store.persist.hasHydrated() });
  // The validated resume from the chosen file, held while the import dialog asks what to do with it.
  const [pendingImport, setPendingImport] = useState<Resume | null>(null);
  const importOpen = pendingImport !== null;
  const importWasOpen = useRef(false);
  // Set while the Undo import toast shows; null once it has gone.
  const [undoable, setUndoable] = useState<UndoableImport | null>(null);
  // True while the pointer is over the toast or focus is in it, which stops its 10 s.
  const [toastPaused, setToastPaused] = useState(false);
  const toastRef = useRef<HTMLDivElement>(null);
  const importButtonRef = useRef<HTMLButtonElement>(null);
  // True while this frame itself replaces the resume for an import or its Undo, so that change isn't
  // taken for an edit that ends the Undo.
  const replacingRef = useRef(false);
  const importCountRef = useRef(0);
  // Set when Undo put the previous resume back but couldn't save it. Its backup is then kept, as the
  // only saved copy, until a later save of the resume works.
  const [restoreUnsaved, setRestoreUnsaved] = useState(false);
  // The pane shown below the lg breakpoint, where the two don't fit side by side.
  const [tab, setTab] = useState<BuilderTab>("edit");
  // The editor's last focused element, given focus back when the Edit tab is clicked.
  const editorFocusRef = useRef<HTMLElement | null>(null);
  // The section whose editor card last held focus, marked in the rail. The builder opens on Header.
  const [activeSection, setActiveSection] = useState<SectionId>("header");
  useBuilderPrintTitle();
  // The preview's padded box, which the zoomed sheet is fitted to.
  const previewPaneRef = useRef<HTMLDivElement>(null);
  const zoom = useBuilderPreviewZoom(previewPaneRef);

  function selectTab(next: BuilderTab, by: "click" | "key") {
    // A tap on the selected tab changes nothing, so focus stays on the tab.
    if (next === tab) return;
    // Arrow keys keep focus in the tablist, as WAI-ARIA tabs do; a click means the user wants to edit.
    if (next !== "edit" || by !== "click") {
      setTab(next);
      return;
    }
    // The pane must be visible before its field can take focus. preventScroll: the field may be
    // scrolled out of view, and the editor keeps the scroll position it had.
    flushSync(() => setTab(next));
    if (editorFocusRef.current?.isConnected) editorFocusRef.current.focus({ preventScroll: true });
  }

  /** Shows the section's editor card from the rail: the Edit tab, the card scrolled into view, focus on its first field. */
  function jumpToSection(section: SectionId) {
    // The pane must be visible before the card can scroll into view or take focus.
    flushSync(() => setTab("edit"));
    // Looked up at click time: cards remount and move, and the section list renders nothing until hydrated.
    const wrapper = frameRef.current?.querySelector(`[data-section="${section}"]`);
    // The wrapper may be a `contents` box with no layout of its own, so scroll its card.
    const card = wrapper?.querySelector("section");
    // No card yet (before hydration): leave the rail on the section the editor really shows.
    if (!card) return;
    setActiveSection(section);
    card.scrollIntoView({ block: "start" });
    // Its content, after the title row: the controls in tab order (so a roving radio group's checked radio),
    // never a drag handle (the card's or a row's), which Space would pick up.
    const body = card.lastElementChild ?? card;
    const controls = [...body.querySelectorAll<HTMLElement>("input, textarea, select, button")].filter(
      (control) => control.tabIndex >= 0 && !control.matches(':disabled, [aria-roledescription="sortable"]'),
    );
    // The first field or collapsed entry, in document order, so focus stays near the card's top instead of
    // jumping into a later open entry below the fold; else the card's first control.
    const control = controls.find((candidate) => candidate.matches('input, textarea, select, [aria-expanded="false"]')) ?? controls[0];
    control?.focus({ preventScroll: true });
  }

  /** Replaces the resume for an import or its Undo. Returns whether it was saved. */
  function replaceForImport(resume: Resume): boolean {
    replacingRef.current = true;
    try {
      return replaceResume(resume);
    } finally {
      replacingRef.current = false;
    }
  }

  /** Hides the toast. If focus is in it, focus moves to Import JSON rather than falling to the page. */
  function closeUndoToast() {
    if (toastRef.current?.contains(document.activeElement)) {
      importButtonRef.current?.focus();
    }
    setToastPaused(false);
    setUndoable(null);
  }

  /** Ends the chance to undo: the backup has no further use, so it is deleted with the toast. */
  const endUndo = useEffectEvent(() => {
    storage.clearBackup();
    closeUndoToast();
  });

  // Ends the Undo after 10 s, unless the toast is hovered or focused, or a second import's dialog is
  // open (ending it behind the dialog would make that import undo to the first one, losing the resume
  // from before it), which restarts the 10 s once they aren't. A new import sets a new object, which
  // restarts them too.
  useEffect(() => {
    if (!undoable || toastPaused || importOpen) return;
    const timer = setTimeout(endUndo, UNDO_TOAST_MS);
    return () => clearTimeout(timer);
  }, [undoable, toastPaused, importOpen]);

  // Leaving the builder (e.g. for the privacy page) or the page (closing or reloading the tab, which
  // unmounts nothing) ends the Undo too, which the timer and the subscription below can't do once
  // they are cleaned up or never run, so the backup is deleted here. A ref, as a cleanup keyed on
  // `undoable` would also run on a second import and delete its new backup.
  const undoRef = useRef<UndoableImport | null>(null);
  useEffect(() => {
    undoRef.current = undoable;
  }, [undoable]);
  useEffect(() => {
    // Whether the backup of the Undo still offered was deleted when the page was hidden.
    let stashed = false;
    // The import is saved first (this runs before the provider's own save on leaving), and the
    // backup deleted only once it is: until then, it may be the only saved copy of the last edits.
    function clearLiveBackup() {
      if (undoRef.current && storage.flush()) {
        storage.clearBackup();
        stashed = true;
      }
    }
    // A hidden page may be killed (mobile browsers do so to backgrounded tabs) with no pagehide, and
    // one put in the back/forward cache comes back with its toast. So the backup is deleted when the
    // page is hidden, and written again if it is shown while the Undo is still offered.
    function rewriteLiveBackup() {
      const live = undoRef.current;
      const wasStashed = stashed;
      stashed = false;
      if (!wasStashed || !live) return;
      if (live.backupSaved && !storage.saveBackup(live.previous)) {
        setUndoable((current) => (current === live ? { ...live, backupSaved: false } : current));
      }
    }
    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") clearLiveBackup();
      else rewriteLiveBackup();
    }
    window.addEventListener("pagehide", clearLiveBackup);
    window.addEventListener("pageshow", rewriteLiveBackup);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", clearLiveBackup);
      window.removeEventListener("pageshow", rewriteLiveBackup);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      clearLiveBackup();
    };
  }, [storage]);

  // Once a save works again, the restored resume (or a later edit of it) is saved, so the backup kept
  // for it has no further use. Listened to synchronously, so that a save made by a new import is
  // seen before that import writes its own backup.
  useEffect(() => {
    if (!restoreUnsaved) return;
    return storage.subscribe(() => {
      if (storage.getStatus() === "ok") {
        storage.clearBackup();
        setRestoreUnsaved(false);
      }
    });
  }, [restoreUnsaved, storage]);

  // Any other change to the imported resume (an edit, Start blank, Delete) ends the Undo, which would
  // otherwise throw that change away without asking.
  useEffect(() => {
    if (!undoable) return;
    return store.subscribe((state) => {
      if (!replacingRef.current && state.resume !== undoable.imported) {
        endUndo();
      }
    });
  }, [undoable, store]);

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
  useEffect(() => {
    if (importOpen) {
      importWasOpen.current = true;
    } else if (importWasOpen.current) {
      importWasOpen.current = false;
      importButtonRef.current?.focus();
    }
  }, [importOpen]);

  // Opens the resume imported on the landing page, once the saved resume is read back (that read
  // would overwrite it). With none saved there is nothing to lose, so it is opened as it is;
  // otherwise it waits in the import dialog, like a file chosen here. The hand-off is taken once,
  // so a later run finds nothing. The dialog state is set in a microtask because the
  // react-hooks/set-state-in-effect lint rejects setting it in the effect itself.
  useEffect(() => {
    if (!hydrated || leavingRef.current) return;
    const imported = takeImport();
    if (!imported) return;
    if (storage.hasSavedResume()) {
      queueMicrotask(() => {
        setImportExportError(undefined);
        setPendingImport(imported);
      });
    } else {
      replaceResume(imported);
    }
  }, [hydrated, storage, replaceResume]);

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

  /**
   * If the chosen file is a valid resume, asks what to do with it. Files are ignored until the saved
   * resume is read back, as that read would overwrite the import, and one is dropped if the resume
   * is deleted while it is read: importing it then would save it again.
   */
  function handleImportRead(result: ImportResult) {
    if (leavingRef.current) return;
    if (result.ok) {
      setImportError(null);
      setImportExportError(undefined);
      setPendingImport(result.resume);
    } else {
      setImportError(result.error);
    }
  }

  /**
   * Backs up the resume (synchronously, as the autosave is debounced), replaces it with the pending
   * import and shows the Undo import toast. An import made while the toast still shows is undone back
   * to the resume from before the first one, which nothing has changed since, so that one isn't lost.
   */
  function handleReplaceImport() {
    if (leavingRef.current || !pendingImport) return;
    // This import's backup replaces any kept for an earlier Undo.
    setRestoreUnsaved(false);
    const previous = undoable?.previous ?? store.getState().resume;
    // Save any pending edit first, so that if the import can't be saved, the saved resume is the
    // one being replaced as last edited. If that edit can't be saved, the backup is the only saved
    // copy of it, so it is never dropped below.
    const editsSaved = storage.flush();
    let backupSaved = storage.saveBackup(previous);
    let importSaved = replaceForImport(pendingImport);
    if (!importSaved && backupSaved && editsSaved) {
      // The backup may be what filled storage: drop it and try saving the import again, even though
      // `previous` is then kept only in memory (on a second import, the saved resume is the first
      // import, not `previous`). If that save fails too, the backup wasn't what stopped it (storage
      // blocked, or an unread value kept from being overwritten), so it is put back.
      storage.clearBackup();
      importSaved = storage.flush();
      backupSaved = importSaved ? false : storage.saveBackup(previous);
    }
    // The pause isn't reset: a toast already showing may still be hovered or focused, and a hidden
    // one is never paused.
    importCountRef.current += 1;
    setUndoable({ previous, imported: pendingImport, backupSaved, importSaved, id: importCountRef.current });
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
   * replaceResume saves it right away. Only if that save worked is the backup deleted: until then it is
   * the only saved copy of the restored resume, and the header says it wasn't saved. The toast goes,
   * so focus moves to Import JSON.
   */
  function handleUndoImport() {
    if (leavingRef.current || !undoable) return;
    if (replaceForImport(undoable.previous)) {
      storage.clearBackup();
    } else {
      setRestoreUnsaved(true);
    }
    importButtonRef.current?.focus();
    closeUndoToast();
  }

  /** Opens the browser's print dialog, where the resume can be saved as a PDF. */
  function handleExportPdf() {
    window.print();
  }

  return (
    <div ref={frameRef} className="flex min-h-0 flex-1 flex-col print:block">
      <BuilderHeader
        appName={data.appName}
        saveStatus={saveStatus(storageStatus, hydrated)}
        importError={
          importError ?? (restoreUnsaved ? "Your previous resume is back, but it couldn't be saved in this browser." : null)
        }
        importButtonRef={importButtonRef}
        onDelete={handleDelete}
        onImportJson={importPicker.open}
        onExportJson={handleExportJson}
        onExportPdf={handleExportPdf}
        onStartBlank={() => setStartBlankOpen(true)}
      />
      <div className="flex min-h-0 flex-1 print:block">
        <SectionRail activeSection={activeSection} onSelectSection={jumpToSection} />
        <main className="flex min-h-0 min-w-0 flex-1 max-lg:flex-col print:block">
          <BuilderTabs selected={tab} onSelect={selectTab} />
          {/* The inactive pane is positioned against this box, under the tabs, so both panes are the same height. */}
          <div className="relative flex min-h-0 min-w-0 flex-1 print:block">
            {/* Each pane is `relative` so the scroll box clips its sr-only text; positioned outside, it stretched the page. */}
            <section
              id={builderPanelIds.edit}
              role="tabpanel"
              aria-label="Editor"
              onFocus={(event) => {
                editorFocusRef.current = event.target;
                // Every card is tagged with its section.
                const tagged = event.target.closest<HTMLElement>("[data-section]")?.dataset.section;
                const section = SECTION_IDS.find((id) => id === tagged);
                if (section) setActiveSection(section);
              }}
              className={`relative flex w-150 shrink-0 flex-col gap-6 overflow-y-auto scroll-pt-6 border-r border-border bg-dot-grid p-6 max-lg:min-h-0 max-lg:w-auto max-lg:flex-1 max-lg:border-r-0 print:hidden ${
                tab === "edit" ? "" : inactivePane
              }`}
            >
              <h1 className="sr-only">Resume editor</h1>
              {/* `contents` wrappers tag a card with its section for the rail without adding a box to the layout. */}
              <div data-section="header" className="contents">
                <BuilderHeaderEditor />
              </div>
              <BuilderSectionList />
              <div data-section="references" className="contents">
                {/* Remounted when the whole resume is replaced, so no entry from the old one stays open. */}
                <BuilderReferencesEditor key={`references-${replacements}`} />
              </div>
              <div data-section="style" className="contents">
                {/* Remounted with the resume too, so an invalid hex draft and its error don't outlive it. */}
                <BuilderAccentColorEditor key={`accent-${replacements}`} />
              </div>
            </section>
            <section
              id={builderPanelIds.preview}
              role="tabpanel"
              aria-label="Preview"
              className={`relative min-w-0 flex-1 overflow-y-auto bg-dot-grid max-lg:min-h-0 print:visible print:static print:overflow-visible print:bg-none ${
                tab === "preview" ? "" : inactivePane
              }`}
            >
              {/* Safe centring: a sheet wider than the pane overflows to the right, where it can be scrolled to. */}
              <div
                ref={previewPaneRef}
                className="flex flex-col items-center-safe gap-3 px-6 pt-4 pb-10 max-lg:px-4 print:block print:p-0"
                style={{ "--preview-zoom": zoom / 100 } as CSSProperties}
              >
                {/* As wide as the zoomed sheet, so it lines up with the sheet's edges, but never wider
                    than the pane, so the zoom controls stay in view when the sheet overflows. */}
                <div className="w-[calc(210mm*var(--preview-zoom))] max-w-full print:hidden">
                  <BuilderPreviewToolbar {...toolbar} pageCount={pageCount} zoom={zoom} onZoomIn={noop} onZoomOut={noop} />
                </div>
                {/* The sheet is scaled by the toolbar's zoom, and prints at full size. */}
                <div className="[zoom:var(--preview-zoom)] print:[zoom:1]">
                  <BuilderPreview onPageCountChange={setPageCount} />
                </div>
              </div>
            </section>
          </div>
        </main>
      </div>
      <input {...importPicker.inputProps} />
      <BuilderDeleteDialog
        open={deleteOpen}
        fullName={hydrated ? fullName : ""}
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
      <BuilderUndoToast
        ref={toastRef}
        shown={undoable !== null}
        backupSaved={undoable?.backupSaved ?? true}
        importSaved={undoable?.importSaved ?? true}
        importId={undoable?.id ?? 0}
        onUndo={handleUndoImport}
        onPauseChange={setToastPaused}
      />
      <BuilderStartBlankDialog
        open={startBlankOpen}
        onCancel={() => setStartBlankOpen(false)}
        onConfirm={handleConfirmStartBlank}
      />
    </div>
  );
}
