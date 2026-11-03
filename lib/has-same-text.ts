// What Paged.js adds to a word it breaks at a page's end; layout.js, hyphenateAtBreak.
const BREAK_HYPHEN = "‑";

const WHITESPACE_AND_BREAK_HYPHENS = new RegExp(`[\\s${BREAK_HYPHEN}]`, "g");

/** Whether `a` and `b` hold the same text, ignoring whitespace and the hyphens of words broken across pages. */
export function hasSameText(a: string, b: string): boolean {
  return a.replace(WHITESPACE_AND_BREAK_HYPHENS, "") === b.replace(WHITESPACE_AND_BREAK_HYPHENS, "");
}
