/** The resume's margins on an A4 page, in mm. */
export const PAGE_MARGIN_MM = { top: 17, side: 19, bottom: 16 };

const CONTENT_WIDTH_MM = 210 - 2 * PAGE_MARGIN_MM.side;
const CONTENT_HEIGHT_MM = 297 - PAGE_MARGIN_MM.top - PAGE_MARGIN_MM.bottom;

const AVOID_BREAK_CLASS = "break-inside-avoid";

/**
 * Lets the `break-inside: avoid` blocks in `content` that are taller than a page break
 * inside, measured once at the page's width on a copy inside `measureIn`, so `content` can be
 * out of the layout. Left to avoid breaks, the browser would move such a block whole to the
 * next page and leave a gap where it started. By its class, not an inline style: Paged.js
 * takes any element with a style attribute for one with `display: none`
 * (modules/filters/undisplayed.js), so a heading's `break-after: avoid` would skip the block
 * and land on the next section. A break before that section would then select the block,
 * emptying the page and laying the block out again from its start. Returns the released blocks.
 */
export function releaseTallBlocks(content: Element, measureIn: Element): Element[] {
  const selector = `.${AVOID_BREAK_CLASS}`;
  const probe = document.createElement("div");
  probe.style.cssText = `position: absolute; visibility: hidden; width: ${CONTENT_WIDTH_MM}mm`;
  const page = document.createElement("div");
  page.style.height = `${CONTENT_HEIGHT_MM}mm`;
  probe.append(page, content.cloneNode(true));
  measureIn.append(probe);
  try {
    const pageHeight = page.getBoundingClientRect().height;
    const blocks = content.querySelectorAll(selector);
    const released = [...probe.querySelectorAll(selector)].flatMap((copy, index) =>
      copy.getBoundingClientRect().height > pageHeight ? [blocks[index]] : [],
    );
    for (const block of released) block.classList.remove(AVOID_BREAK_CLASS);
    return released;
  } finally {
    probe.remove();
  }
}

/** Makes blocks that `releaseTallBlocks` released avoid breaks again. */
export function restoreTallBlocks(blocks: readonly Element[]) {
  for (const block of blocks) block.classList.add(AVOID_BREAK_CLASS);
}
