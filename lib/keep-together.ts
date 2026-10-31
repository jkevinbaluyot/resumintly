// Paged.js 0.4.3 only keeps a `break-inside: avoid` block whole when the block is the first
// thing past the page; a block that starts on the page and runs past it is split, and so is
// one the browser already moved past the page whole, when the break lands inside it (its
// avoidBreakInside is never called; node_modules/pagedjs/src/chunker/layout.js,
// findOverflow). This moves the break before such a block, from Paged.js's onOverflow hook.

const avoidsBreakInside = (element: Element) => getComputedStyle(element).breakInside === "avoid";
const avoidsBreakAfter = (element: Element) => getComputedStyle(element).breakAfter === "avoid";

// Rounding slack, in px, when comparing boxes with the page's edges.
const SLACK_PX = 1;

// An element's boxes, one per column it runs through: Paged.js lays a page's overflow out in
// columns to the right of the page, so a block split at the page's foot has a box there and
// one at the top of the next column, which its bounding box would hide.
const boxesOf = (element: Element) => [...element.getClientRects()];

const isElement = (node: Node): node is Element => node.nodeType === 1; // Node.ELEMENT_NODE

/**
 * Whether anything shows before `element` on the page `rendered`: an element, or text that
 * isn't blank, before it or before one of the elements around it. The elements around it
 * may be the parts of a section or entry continued from the last page, which are empty.
 */
function hasContentBefore(element: Element, rendered: Element) {
  for (let node: Node | null = element; node && node !== rendered; node = node.parentNode) {
    for (let sibling = node.previousSibling; sibling; sibling = sibling.previousSibling) {
      if (isElement(sibling) || sibling.textContent?.trim()) return true;
    }
  }
  return false;
}

/**
 * The overflow to cut from a page instead of `overflow`, or undefined to keep it. `overflow`
 * runs from where Paged.js breaks the page to the end of `rendered`, the page's content, and
 * is undefined when the content fits; `bounds` is the page's content box.
 *
 * The page breaks before the outermost element around the break that starts past the page,
 * else before the outermost `break-inside: avoid` block around it that starts on the page
 * and fits on one; then also before a `break-after: avoid` heading just above. A block that
 * starts at the top of the page or is the page's first content, or is taller than a page,
 * is split as before: moving it would leave the page empty.
 */
export function keepTogether(
  overflow: Range | undefined,
  rendered: Element,
  bounds: DOMRectReadOnly,
): Range | undefined {
  if (!overflow) return undefined;
  const { startContainer, startOffset } = overflow;
  // The node the page breaks at: a child when the range starts between nodes, else the text it starts in.
  const breakNode = startContainer.childNodes[startOffset] ?? startContainer;

  const firstBox = (element: Element) => boxesOf(element)[0];
  const startsPastPage = (element: Element) => {
    const box = firstBox(element);
    return box !== undefined && (box.left >= bounds.right - SLACK_PX || box.top >= bounds.bottom - SLACK_PX);
  };
  const startsBelowTop = (element: Element) => {
    const box = firstBox(element);
    return box !== undefined && !startsPastPage(element) && box.top > bounds.top + SLACK_PX;
  };
  const fitsOnPage = (element: Element) =>
    boxesOf(element).reduce((height, box) => height + box.height, 0) <= bounds.height + SLACK_PX;

  // The elements around the break, innermost first, up to the page's content.
  const around: Element[] = [];
  const first = isElement(breakNode) ? breakNode : breakNode.parentElement;
  for (let node = first; node && node !== rendered && rendered.contains(node); node = node.parentElement) {
    around.push(node);
  }

  // Above the break: the elements around it except the one it starts at, which isn't split.
  const above = isElement(breakNode) ? around.slice(1) : around;
  let start =
    above.findLast(startsPastPage) ??
    above.findLast((node) => avoidsBreakInside(node) && fitsOnPage(node) && startsBelowTop(node)) ??
    (isElement(breakNode) ? breakNode : undefined);
  if (!start) return undefined;

  const heading = start.previousElementSibling;
  if (heading && avoidsBreakAfter(heading) && startsBelowTop(heading) && hasContentBefore(heading, rendered)) {
    start = heading;
  }
  // A break before the page's first content would leave the page empty: Paged.js would lay
  // the same content out again on the next page, and stop with "Layout repeated".
  if (start === breakNode || !hasContentBefore(start, rendered)) return undefined;

  const range = document.createRange();
  range.setStartBefore(start);
  range.setEndAfter(rendered.lastChild ?? rendered);
  return range;
}
