// How far text may start past the content box's right edge and still be on the page, in px. The
// next column starts over 1000 CSS px past it, so this only covers rounding.
const RIGHT_TOLERANCE_PX = 1;

// How far a line's box may end past the content box's foot and still be on the page, in px: a
// line's box is taller than the line itself when the leading is tight.
const FOOT_TOLERANCE_PX = 3;

/**
 * Whether text in a page's content box `content` lies where it doesn't show: in a column to the
 * right of the box, where Paged.js lays out what overflows a page, or past the box's foot. Such
 * text is still in the DOM, so comparing the pages' text can't find it. The boxes are measured as
 * shown, so both sides are under the same zoom. The top and left aren't checked: a heading's tight
 * leading overhangs the top. Boxes with no width aren't text that shows, wherever they are.
 */
export function hasTextOutOfSight(content: Element): boolean {
  const box = content.getBoundingClientRect();
  const range = content.ownerDocument.createRange();
  const walker = content.ownerDocument.createTreeWalker(content, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim()) continue;
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) {
      if (rect.width === 0) continue;
      if (rect.left > box.right + RIGHT_TOLERANCE_PX || rect.bottom > box.bottom + FOOT_TOLERANCE_PX) return true;
    }
  }
  return false;
}
