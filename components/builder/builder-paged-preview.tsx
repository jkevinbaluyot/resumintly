"use client";

import { Handler, Previewer, registerHandlers, type Layout, type Page } from "pagedjs";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { HarvardTemplate } from "@/components/harvard-template/harvard-template";
import { debounce } from "@/lib/debounce";
import { keepTogether } from "@/lib/keep-together";
import type { Resume } from "@/lib/resume-schema";

/** How far past the content box's right edge content counts as overflowing, in px. */
const OVERFLOW_TOLERANCE_PX = 1;

/** Keeps entries and sections that fit on a page from being split across pages. */
class KeepTogether extends Handler {
  /**
   * Paged.js lays a page's overflow out in columns to its right and counts content as
   * overflowing past the content box's edge plus a gap it measures in CSS pixels. The
   * page's boxes are measured as shown, so under the preview's zoom the next column began
   * before that point: content there was never cut from the page, which hid it. Every
   * column past the content box's edge is overflow, so count from just past that edge. Not
   * from the edge itself: a blank field is an empty block with no width on that edge, and
   * it would count as overflowing, breaking the page before its entry.
   */
  onPageLayout(_wrapper: Element, _breakToken: unknown, layout: Layout) {
    layout.gap = OVERFLOW_TOLERANCE_PX;
  }

  onOverflow(overflow: Range | undefined, rendered: Element, bounds: DOMRectReadOnly) {
    return keepTogether(overflow, rendered, bounds);
  }
}

/**
 * Stops each page's resize handling once it is laid out. It runs when a page's height changes,
 * which only a zoom does (the preview's, or the print zoom), and does no re-flowing then: a
 * finished page ignores overflow and nothing handles underflow. All it can do is throw, from a
 * frame nothing can catch (chunker/page.js, checkUnderflowAfterResize). A re-split handles edits.
 * Removing the listeners also removes Paged.js's guard that resets a page's `scrollLeft` to 0.
 */
class StopResizeHandling extends Handler {
  afterPageLayout(_pageElement: Element, page: Page) {
    page.removeListeners();
  }
}

// Once, when the module loads: Paged.js keeps its handlers module-wide, for every split.
registerHandlers(KeepTogether, StopResizeHandling);

export type BuilderPagedPreviewProps = {
  resume: Resume;
  /** Called with the number of pages after each split that shows; not after a failed or outdated one. */
  onPageCountChange?: (pageCount: number) => void;
  /** Makes the paginator for each split; tests pass a stand-in, as jsdom can't lay out pages. */
  createPreviewer?: () => Previewer;
};

// The page's margins, in mm, and the content box they leave on an A4 page.
const margin = { top: 17, side: 19, bottom: 16 };
const contentWidthMm = 210 - 2 * margin.side;
const contentHeightMm = 297 - margin.top - margin.bottom;

// Only the page rules, passed as text, so Paged.js neither fetches nor parses the app's
// Tailwind stylesheets; the pages still pick up their utility classes from the document.
// A4 pages with the resume's margins and a "page / pages" footer 8mm above the bottom edge.
// Paged.js reads break-inside from the computed style, but "avoid" before or after a
// block only from the rules it is given, so the heading utility is repeated here.
const pageCss = `
@page {
  size: A4;
  margin: ${margin.top}mm ${margin.side}mm ${margin.bottom}mm;
  @bottom-center {
    content: counter(page) " / " counter(pages);
    font-size: 6.5pt;
    color: var(--ink-muted);
    vertical-align: bottom;
    padding-bottom: 8mm;
  }
}
.break-after-avoid { break-after: avoid; }
`;

/** Milliseconds without edits before the pages are split again. */
const REPAGINATE_DELAY_MS = 300;

const createPagedPreviewer = () => new Previewer();

/**
 * Lets the `break-inside: avoid` blocks in `content` that are taller than a page break
 * inside, measured once at the page's width inside `measureIn`. Paged.js lays a page out a
 * piece at a time, and while such a block is only partly laid out it still fits, so the
 * browser would move it whole to the next page and leave a gap where it started. By its
 * class, not an inline style: Paged.js takes any element with a style attribute for one with
 * `display: none` (modules/filters/undisplayed.js), so a heading's `break-after: avoid` would
 * skip the block and land on the next section. A break before that section would then select
 * the block, emptying the page and laying the block out again from its start.
 */
function releaseTallBlocks(content: HTMLElement, measureIn: HTMLElement) {
  const probe = document.createElement("div");
  probe.style.cssText = `position: absolute; visibility: hidden; width: ${contentWidthMm}mm`;
  const page = document.createElement("div");
  page.style.height = `${contentHeightMm}mm`;
  probe.append(page, content);
  measureIn.append(probe);
  try {
    const pageHeight = page.getBoundingClientRect().height;
    for (const block of content.querySelectorAll(".break-inside-avoid")) {
      if (block.getBoundingClientRect().height > pageHeight) block.classList.remove("break-inside-avoid");
    }
  } finally {
    content.remove();
    probe.remove();
  }
}

/**
 * Removes a paginator's pages, their observers and listeners, and its page styles. A split
 * that failed early may not have made its pages area or styles yet, and Paged.js throws on
 * destroying them then, which would leave the rest in the document.
 */
function tearDown({ chunker, polisher }: Previewer) {
  chunker.removePages();
  if (chunker.pagesArea) chunker.destroy();
  if (polisher.styleEl) polisher.destroy();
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
 * split. A failed split is removed and the last good pages stay. A split's pages stay hidden
 * until it ends and they replace the last ones.
 */
function createPaginator(
  source: HTMLElement,
  pages: HTMLElement,
  createPreviewer: () => Previewer,
  onPaginated: (pageCount: number) => void,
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
    if (disposed) return undefined;
    const template = source.firstElementChild;
    if (!template) return undefined;
    let previewer: Previewer | undefined;
    try {
      // A copy, because Paged.js marks up and splits the content it is given.
      const content = document.createElement("div");
      content.append(template.cloneNode(true));
      releaseTallBlocks(content, pages);
      previewer = createPreviewer();
      const flow = await previewer.preview(content, [{ [window.location.href]: pageCss }], pages);
      // Named like the toolbar's counter, so each page can be found and told apart.
      flow.pages.forEach((page, index) => {
        page.element.setAttribute("role", "article");
        page.element.setAttribute("aria-label", `Page ${index + 1} of ${flow.pages.length}`);
      });
      return previewer;
    } catch {
      if (previewer) tearDown(previewer);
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
          // In one go, so the old and new pages never show together.
          if (shown) tearDown(shown);
          previewer.chunker.pagesArea?.setAttribute("data-shown", "");
          shown = previewer;
          onPaginated(previewer.chunker.pages.length);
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
export function BuilderPagedPreview({
  resume,
  onPageCountChange,
  createPreviewer = createPagedPreviewer,
}: BuilderPagedPreviewProps) {
  const sourceRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef<HTMLDivElement>(null);
  const paginatorRef = useRef<Paginator | null>(null);
  const [paginated, setPaginated] = useState(false);
  // Called once a split ends, with the latest callback, so a new one doesn't restart the paginator.
  const handlePaginated = useEffectEvent((pageCount: number) => {
    // Right away, as the pages already show: the resume mustn't paint beside them.
    flushSync(() => setPaginated(true));
    onPageCountChange?.(pageCount);
  });

  useEffect(() => {
    const source = sourceRef.current;
    const pages = pagesRef.current;
    if (!source || !pages) return;
    const paginator = createPaginator(source, pages, createPreviewer, handlePaginated);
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
      {/* Until the first pages are ready, the unsplit resume shows on one A4 sheet with the
          pages' margins; then it is hidden, so it isn't read out twice. */}
      <div hidden={paginated} className="min-h-[297mm] w-[210mm] bg-paper px-[19mm] pt-[17mm] pb-[16mm]">
        <div ref={sourceRef}>
          <HarvardTemplate resume={resume} />
        </div>
      </div>
      {/* Paged.js adds a pages area for each split, and the A4 pages in it. One being split is
          out of sight and out of flow until it is marked as shown, but still laid out, as
          Paged.js measures its pages (so no display: none). This spaces the shown pages apart
          on screen; in print, Paged.js's CSS sets the area to display: block, so the gap has
          no effect. */}
      <div
        ref={pagesRef}
        className="[print-color-adjust:exact] [&>div:not([data-shown])]:absolute [&>div:not([data-shown])]:h-0 [&>div:not([data-shown])]:overflow-hidden [&>div:not([data-shown])]:invisible [&>div[data-shown]]:flex [&>div[data-shown]]:flex-col [&>div[data-shown]]:gap-[6mm] [&>div>div]:bg-paper"
      />
    </div>
  );
}
