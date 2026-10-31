"use client";

import { Previewer } from "pagedjs";
import { useEffect, useRef, useState } from "react";
import { HarvardTemplate } from "@/components/harvard-template/harvard-template";
import { debounce } from "@/lib/debounce";
import type { Resume } from "@/lib/resume-schema";

export type BuilderPagedPreviewProps = {
  resume: Resume;
  /** Makes the paginator for each split; tests pass a stand-in, as jsdom can't lay out pages. */
  createPreviewer?: () => Previewer;
};

// Only the page rules, passed as text, so Paged.js neither fetches nor parses the app's
// Tailwind stylesheets; the pages still pick up their utility classes from the document.
// Each sheet the template draws (an <article>) is a whole page with its own margins, so
// Paged.js starts every sheet but the first on a new page.
const pageCss = "@page { size: A4; margin: 0; } article + article { break-before: page; }";

/** Milliseconds without edits before the pages are split again. */
const REPAGINATE_DELAY_MS = 300;

const createPagedPreviewer = () => new Previewer();

/** Removes a paginator's pages, their observers and listeners, and its page styles. */
function tearDown(previewer: Previewer) {
  previewer.chunker.removePages();
  previewer.chunker.destroy();
  previewer.polisher.destroy();
}

type Paginator = {
  /** Splits the pages now the first time, then 300 ms after the last of a burst of calls. */
  schedule: () => void;
  /** Drops a pending split and removes the pages, now or once a running split ends. */
  dispose: () => void;
};

/**
 * Splits a copy of `source`'s content into pages inside `pages`, one split at a time. A
 * split can't be stopped (Paged.js's `chunker.stop()` doesn't abort), so when the resume
 * changes during one, it runs to the end, its pages are removed and the latest resume is
 * split. A failed split is removed and the last good pages stay.
 */
function createPaginator(
  source: HTMLElement,
  pages: HTMLElement,
  createPreviewer: () => Previewer,
  onPaginated: () => void,
): Paginator {
  // Bumped by every request, so a split knows whether the resume changed while it ran.
  let generation = 0;
  let running = false;
  let disposed = false;
  let shown: Previewer | undefined;
  let scheduled = false;

  /** Splits the current content once; resolves with the paginator, or undefined if it failed. */
  async function split(): Promise<Previewer | undefined> {
    await document.fonts.ready;
    const template = source.firstElementChild;
    if (!template) return undefined;
    // A copy, because Paged.js marks up and splits the content it is given.
    const content = document.createElement("div");
    content.append(template.cloneNode(true));
    const previewer = createPreviewer();
    try {
      await previewer.preview(content, [{ [window.location.href]: pageCss }], pages);
      return previewer;
    } catch {
      tearDown(previewer);
      return undefined;
    }
  }

  async function paginate() {
    // The running split sees the new generation and splits again when it ends.
    if (running) return;
    running = true;
    try {
      while (!disposed) {
        const requested = generation;
        const previewer = await split();
        if (disposed || requested !== generation) {
          if (previewer) tearDown(previewer);
          continue;
        }
        if (previewer) {
          if (shown) tearDown(shown);
          shown = previewer;
          onPaginated();
        }
        break;
      }
    } finally {
      running = false;
    }
  }

  function request() {
    generation += 1;
    void paginate();
  }

  const debounced = debounce(request, REPAGINATE_DELAY_MS);

  return {
    schedule: () => {
      if (scheduled) {
        debounced.run();
        return;
      }
      scheduled = true;
      request();
    },
    dispose: () => {
      disposed = true;
      debounced.cancel();
      if (shown) tearDown(shown);
      shown = undefined;
    },
  };
}

/**
 * The resume split into A4 pages by Paged.js. React renders the template into a source
 * node; once the fonts are ready a copy of it is paginated into a node React doesn't own,
 * and again 300 ms after edits stop. Until the first pages are ready the source itself shows.
 */
export function BuilderPagedPreview({ resume, createPreviewer = createPagedPreviewer }: BuilderPagedPreviewProps) {
  const sourceRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef<HTMLDivElement>(null);
  const paginatorRef = useRef<Paginator | null>(null);
  const [paginated, setPaginated] = useState(false);

  useEffect(() => {
    const source = sourceRef.current;
    const pages = pagesRef.current;
    if (!source || !pages) return;
    const paginator = createPaginator(source, pages, createPreviewer, () => setPaginated(true));
    paginatorRef.current = paginator;
    return () => {
      paginator.dispose();
      paginatorRef.current = null;
    };
  }, [createPreviewer]);

  // Runs after the effect above, so the paginator exists; it splits the source as rendered for `resume`.
  useEffect(() => {
    paginatorRef.current?.schedule();
  }, [resume]);

  return (
    <div>
      <div ref={sourceRef} hidden={paginated}>
        <HarvardTemplate resume={resume} />
      </div>
      {/* Paged.js adds its pages area as the only child; this spaces its pages apart on screen. */}
      <div ref={pagesRef} className="[&>div]:flex [&>div]:flex-col [&>div]:gap-[6mm] print:[&>div]:gap-0" />
    </div>
  );
}
