import type { BreakToken } from "pagedjs";

const isText = (node: Node) => node.nodeType === 3; // Node.TEXT_NODE

/** How many siblings come before `node`. */
function indexOf(node: Node) {
  let index = 0;
  for (let before = node.previousSibling; before; before = before.previousSibling) index += 1;
  return index;
}

/** The text `overflow` starts in, or starts just before, and the place in it. */
function startOf({ startContainer, startOffset }: Range) {
  if (isText(startContainer)) return { text: startContainer, offset: startOffset };
  const child = startContainer.childNodes[startOffset];
  return child && isText(child) ? { text: child, offset: 0 } : undefined;
}

/** The index in `parent` of the child holding `previous`, or 0 if the page didn't resume inside `parent`. */
function resumedIndex(parent: Node, previous: BreakToken | undefined) {
  for (let node: Node | null | undefined = previous?.node; node && node !== parent; node = node.parentNode) {
    if (node.parentNode === parent) return indexOf(node);
  }
  return 0;
}

/**
 * Corrects where the next page resumes when Paged.js gets it wrong. To tell where a page broke, it
 * looks for the first text in the source's parent that includes all of the page's text node's text
 * (chunker/layout.js, createBreakToken; utils/dom.js, indexOfTextNode). In repeating text, or among
 * repeated separators, that finds it too early, so the next page starts before where this one
 * ended, repeating text and possibly coming back to a break already seen, which Paged.js logs as
 * "Layout repeated".
 *
 * So the source's text is found by position instead. A page resuming at `previous` rebuilds the
 * elements around it, and each holds its source's children from the one the page resumed in on, the
 * resumed text holding the source's text from `previous.offset` on (chunker/layout.js, append). A
 * break just before a text first in its element stays as Paged.js has it, at the element. A text
 * that doesn't match its source stays as it is, for `CheckText` to fail.
 *
 * Paged.js also takes a page for a loop when its break is in the text it resumed in with no offset,
 * as `equals` skips the offsets if either is 0 (chunker/breaktoken.js), and stops cutting the page.
 * So such a break, which has moved on, overrides `equals`.
 *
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
  const place = indexOf(start.text);
  if (place === 0 && !isText(overflow.startContainer)) return;
  const parent = isText(breakToken.node) ? breakToken.node.parentNode : breakToken.node;
  const source = parent?.childNodes[resumedIndex(parent, previous) + place];
  if (!source || !isText(source)) return;
  const resumed = source === previous?.node;
  const resumedOffset = resumed ? (previous.offset ?? 0) : 0;
  if (source.textContent?.substring(resumedOffset) !== start.text.textContent) return;
  breakToken.node = source;
  breakToken.offset = resumedOffset + start.offset;
  if (resumed && !previous.offset && breakToken.offset > 0) breakToken.equals = () => false;
}
