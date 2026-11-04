"use client";

import { Handler, Previewer, registerHandlers, type BreakToken, type Layout, type Page } from "pagedjs";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { BuilderResumeSheet } from "@/components/builder/builder-resume-sheet";
import { HarvardTemplate } from "@/components/harvard-template/harvard-template";
import { correctBreakToken } from "@/lib/correct-break-token";
import { debounce } from "@/lib/debounce";
import { hasSameText } from "@/lib/has-same-text";
import { hasTextOutOfSight } from "@/lib/has-text-out-of-sight";
import { keepTogether } from "@/lib/keep-together";
import { PAGE_MARGIN_MM as margin, releaseTallBlocks } from "@/lib/release-tall-blocks";
import { removeBreakHyphen } from "@/lib/remove-break-hyphen";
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

/**
 * Fails a split whose pages don't hold the text they were split from. When a page can't advance,
 * Paged.js logs it and ends the split normally, or skips ahead, so `preview()` resolves with text
 * missing or repeated (chunker/layout.js, chunker/chunker.js), or with a page's text in its next
 * column or past its foot, where it doesn't show. Throwing here makes it reject.
 */
class CheckText extends Handler {
  private sourceText = "";

  beforeParsed(content: Element) {
    this.sourceText = content.textContent;
  }

  afterRendered(pages: Page[]) {
    const pagesText = pages.map((page) => page.wrapper?.textContent ?? "").join("");
    if (!hasSameText(this.sourceText, pagesText)) throw new Error("The pages don't match the resume");
    if (pages.some((page) => page.area && hasTextOutOfSight(page.area))) throw new Error("The pages hide some of their text");
  }
}

/** Has each page resume where the last one ended, in repeating text too; see `correctBreakToken`. */
class ResumeAtBreak extends Handler {
  private previous?: BreakToken;

  onPageLayout(_wrapper: Element, breakToken: BreakToken) {
    this.previous = breakToken;
  }

  onBreakToken(breakToken: BreakToken | undefined, overflow: Range | undefined) {
    correctBreakToken(breakToken, overflow, this.previous);
  }
}

/** Keeps a page broken inside a word on its measured lines; see `removeBreakHyphen`. */
class NoBreakHyphen extends Handler {
  afterOverflowRemoved(_removed: DocumentFragment, rendered: Element) {
    removeBreakHyphen(rendered);
  }
}

// Once, when the module loads: Paged.js keeps its handlers module-wide, for every split.
registerHandlers(KeepTogether, StopResizeHandling, CheckText, ResumeAtBreak, NoBreakHyphen);

export type BuilderPagedPreviewProps = {
  resume: Resume;
  /**
   * Called with the number of pages after each split that shows, and with undefined after a split
   * of the latest edit fails, as the unsplit resume then has no count of pages; not after an
   * outdated split.
   */
  onPageCountChange?: (pageCount: number | undefined) => void;
  /** Makes the paginator for each split; tests pass a stand-in, as jsdom can't lay out pages. */
  createPreviewer?: () => Previewer;
};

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
 * split. A split's pages stay hidden until it ends and they replace the last ones. A failed
 * split is removed, and if it was of the latest edit the last pages go too, as they no longer
 * match the resume, and `onFailed` shows the source. `root` has `data-outdated` from each edit until
 * pages of the latest resume show, so printing, which can't wait for a split, uses the source.
 */
function createPaginator(
  root: HTMLElement,
  source: HTMLElement,
  pages: HTMLElement,
  createPreviewer: () => Previewer,
  onPaginated: (pageCount: number) => void,
  onFailed: () => void,
): Paginator {
  // Bumped by every request, so a split knows whether the resume changed while it ran.
  let generation = 0;
  // Bumped by every edit, before the debounce, so a split knows whether its pages are the latest.
  let edits = 0;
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
        const editsSplit = edits;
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
          if (editsSplit === edits) root.removeAttribute("data-outdated");
          onPaginated(previewer.chunker.pages.length);
        } else if (editsSplit === edits) {
          if (shown) tearDown(shown);
          shown = undefined;
          onFailed();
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
      edits += 1;
      root.setAttribute("data-outdated", "");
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
 * and again 300 ms after edits stop. Until the first pages are ready, and after a split of
 * the latest edit fails, the source itself shows.
 */
export function BuilderPagedPreview({
  resume,
  onPageCountChange,
  createPreviewer = createPagedPreviewer,
}: BuilderPagedPreviewProps) {
  const rootRef = useRef<HTMLDivElement>(null);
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
  // Right away, as the pages are already gone: the preview mustn't paint empty.
  const handleFailed = useEffectEvent(() => {
    flushSync(() => setPaginated(false));
    onPageCountChange?.(undefined);
  });

  useEffect(() => {
    const root = rootRef.current;
    const source = sourceRef.current;
    const pages = pagesRef.current;
    if (!root || !source || !pages) return;
    const paginator = createPaginator(root, source, pages, createPreviewer, handlePaginated, handleFailed);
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
    <div ref={rootRef} className="group">
      {/* While there are no pages, the unsplit resume shows on one A4 sheet with the pages'
          margins; once there are it is hidden, so it isn't read out twice. Printing can't wait
          for a split, so while the pages are outdated it prints this instead of them. */}
      <BuilderResumeSheet className={paginated ? "hidden print:group-data-outdated:block" : ""}>
        <div ref={sourceRef}>
          <HarvardTemplate resume={resume} />
        </div>
      </BuilderResumeSheet>
      {/* Paged.js adds a pages area for each split, and the A4 pages in it. One being split is
          out of sight and out of flow until it is marked as shown, but still laid out, as
          Paged.js measures its pages (so no display: none). This spaces the shown pages apart
          on screen; in print, Paged.js's CSS sets the area to display: block, so the gap has
          no effect, and to a full height, so only !important keeps a split in progress off
          the paper. Outdated pages stay off it with this whole node, as an empty node here
          would start a blank page after the source's named page. */}
      <div
        ref={pagesRef}
        className="[print-color-adjust:exact] [&>div:not([data-shown])]:absolute [&>div:not([data-shown])]:h-0 [&>div:not([data-shown])]:overflow-hidden [&>div:not([data-shown])]:invisible [&>div[data-shown]]:flex [&>div[data-shown]]:flex-col [&>div[data-shown]]:gap-[6mm] [&>div>div]:bg-paper print:[&>div:not([data-shown])]:hidden! print:group-data-outdated:hidden"
      />
    </div>
  );
}
