import type { BreakToken } from "pagedjs";

const isText = (node: Node) => node.nodeType === 3; // Node.TEXT_NODE
const isElement = (node: Node): node is Element => node.nodeType === 1; // Node.ELEMENT_NODE

/** The text `overflow` starts in, or starts just before, and the place in it. */
function startOf({ startContainer, startOffset }: Range) {
  if (isText(startContainer)) return { text: startContainer, offset: startOffset };
  const child = startContainer.childNodes[startOffset];
  return child && isText(child) ? { text: child, offset: 0 } : undefined;
}

/**
 * The source's copy of the rendered `text`, found from the element before it, whose `data-ref` the
 * source's copy shares. Undefined if no element comes before it in its parent.
 */
function sourceTextAfterElement(text: Node, sourceNode: Node) {
  let textsBetween = 0;
  let before = text.previousSibling;
  while (before && !isElement(before)) {
    textsBetween += 1;
    before = before.previousSibling;
  }
  const ref = before?.getAttribute("data-ref");
  if (!ref) return undefined;
  const root = sourceNode.getRootNode() as ParentNode;
  let source: Node | null | undefined = root.querySelector(`[data-ref="${ref}"]`)?.nextSibling;
  for (; source && textsBetween > 0; textsBetween -= 1) source = source.nextSibling;
  return source && isText(source) && source.textContent === text.textContent ? source : undefined;
}

/**
 * Corrects where the next page resumes when Paged.js gets it wrong. To tell where a page broke, it
 * looks for the first text in the source's parent that includes all of the page's text node's text
 * (chunker/layout.js, createBreakToken; utils/dom.js, indexOfTextNode). In repeating text, or among
 * repeated separators, that finds it too early, so the next page starts before where this one
 * ended, repeating text and possibly coming back to a break already seen, which Paged.js logs as
 * "Layout repeated".
 *
 * A text with an element before it is never a resumed one, so it holds all of its source text, and
 * the break's place in it stands. It is found in the source from that element. A page resuming at
 * `previous` rebuilds the elements around that text and puts the text in first, holding exactly the
 * source's text from `previous.offset` on (chunker/layout.js, append). So a break in it is
 * `previous.offset` plus the break's place in that text. Any other text stays as it is: adjacent
 * texts with no element before them can still get a wrong break, which `CheckText` then fails.
 * Changes `breakToken` in place, as Paged.js calls its methods. `breakToken` and `overflow` are
 * undefined when a page doesn't break in a text it can tell (chunker/layout.js, createBreakToken,
 * breakAt).
 */
export function correctBreakToken(
  breakToken: BreakToken | undefined,
  overflow: Range | undefined,
  previous: BreakToken | undefined,
) {
  if (!breakToken || !overflow) return;
  const start = startOf(overflow);
  if (!start) return;
  const source = sourceTextAfterElement(start.text, breakToken.node);
  if (source) {
    breakToken.node = source;
    breakToken.offset = start.offset;
    return;
  }
  if (!previous || !isText(overflow.startContainer) || start.text.previousSibling || breakToken.node !== previous.node) return;
  breakToken.offset = (previous.offset ?? 0) + start.offset;
}
