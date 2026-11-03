import type { BreakToken } from "pagedjs";

const isText = (node: Node) => node.nodeType === 3; // Node.TEXT_NODE

/**
 * Corrects where the next page resumes in a text the last page broke in too. To tell where a page
 * broke, Paged.js looks for all of its text node's text in the source's (chunker/layout.js,
 * createBreakToken). In repeating text that finds it too early, so the next page starts before
 * where this one ended, repeating text and possibly coming back to a break already seen, which
 * Paged.js logs as "Layout repeated".
 *
 * A page resuming at `previous` rebuilds the elements around that text and puts the text in first,
 * holding exactly the source's text from `previous.offset` on (chunker/layout.js, append). So
 * a break in it is `previous.offset` plus the break's place in that text. Another text on the page
 * has something before it, and its break isn't relative to `previous`, so it stays as it is. Changes
 * `breakToken` in place, as Paged.js calls its methods. `breakToken` and `overflow` are undefined
 * when a page doesn't break in a text it can tell (chunker/layout.js, createBreakToken, breakAt).
 */
export function correctBreakToken(
  breakToken: BreakToken | undefined,
  overflow: Range | undefined,
  previous: BreakToken | undefined,
) {
  if (!breakToken || !overflow || !previous) return;
  const { startContainer, startOffset } = overflow;
  if (!isText(startContainer) || startContainer.previousSibling || breakToken.node !== previous.node) return;
  breakToken.offset = (previous.offset ?? 0) + startOffset;
}
