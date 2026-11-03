import { isSafeLinkUrl } from "./resume-schema.ts";

export type InlineToken =
  | { type: "text"; text: string }
  | { type: "strong"; children: InlineToken[] }
  | { type: "em"; children: InlineToken[] }
  | { type: "link"; href: string; children: InlineToken[] };

// The longest run of asterisks that can be a marker: `***` is bold and italic.
const MAX_MARKER_RUN = 3;

// `[text](url)`. The text has no brackets, so a link can't hold another link. The url has no
// whitespace, and its parentheses come in pairs, so `/a_(b)` keeps its closing one.
const LINK = /^\[([^[\]]+)\]\(((?:[^\s()]|\([^\s()]*\))+)\)/;

// A scheme with something after it, so `https://` alone doesn't count.
const SCHEME_AND_TARGET = /^[a-z][a-z0-9+.-]*:\/*[^/]/i;

// The length of the run of asterisks at `index`.
function runLength(text: string, index: number): number {
  let end = index;
  while (text.charAt(end) === "*") end += 1;
  return end - index;
}

// The index of the first character at or after `from` that can start a construct. -1 if there is none.
function findConstructStart(text: string, from: number): number {
  const offset = text.slice(from).search(/[*[]/);
  return offset === -1 ? -1 : from + offset;
}

// The link at `start`, if there is one: non-blank text and a url with an http, https or mailto
// scheme. `isSafeLinkUrl` also allows no scheme at all, so the scheme is checked here too.
function matchLink(text: string, start: number): { label: string; href: string; end: number } | undefined {
  const match = LINK.exec(text.slice(start));
  if (!match) return undefined;
  const [whole, label, href] = match;
  if (label.trim() === "" || !SCHEME_AND_TARGET.test(href) || !isSafeLinkUrl(href)) return undefined;
  return { label, href, end: start + whole.length };
}

// The end of the first run at or after `from` that closes a marker of `size` asterisks: it follows
// non-space text and is that long, or `***`, which closes either marker. -1 if there is none.
// A link is skipped whole, so the asterisks in its text or url close nothing outside it.
function findCloserEnd(text: string, from: number, size: number): number {
  let index = findConstructStart(text, from);
  while (index !== -1) {
    const length = runLength(text, index);
    if (length === 0) {
      index = findConstructStart(text, matchLink(text, index)?.end ?? index + 1);
    } else {
      if (/\S/.test(text.charAt(index - 1)) && (length === size || length === MAX_MARKER_RUN)) return index + length;
      index = findConstructStart(text, index + length);
    }
  }
  return -1;
}

// The link at `start` as a token, and where it ends. Its text can hold bold and italic.
function parseLink(text: string, start: number): { token: InlineToken; end: number } | undefined {
  const link = matchLink(text, start);
  if (!link) return undefined;
  return { token: { type: "link", href: link.href, children: parseInlineMarkdown(link.label) }, end: link.end };
}

// The bold or italic span opened by the run of `length` asterisks at `start`, and where it ends.
// A marker has to touch the text it wraps, so a run before a space opens nothing.
function parseSpan(text: string, start: number, length: number): { token: InlineToken; end: number } | undefined {
  const contentStart = start + length;
  if (length > MAX_MARKER_RUN || !/\S/.test(text.charAt(contentStart))) return undefined;
  const strongEnd = length === 1 ? -1 : findCloserEnd(text, contentStart, 2);
  const emEnd = length === 2 ? -1 : findCloserEnd(text, contentStart, 1);
  if (strongEnd === -1 && emEnd === -1) return undefined;
  // In `***`, the marker that closes last wraps the other: `***a** b*` is italic around the bold.
  if (strongEnd >= emEnd) {
    const children = parseInlineMarkdown(text.slice(start + 2, strongEnd - 2));
    return { token: { type: "strong", children }, end: strongEnd };
  }
  const children = parseInlineMarkdown(text.slice(start + 1, emEnd - 1));
  return { token: { type: "em", children }, end: emEnd };
}

// Parses the limited Markdown of a free-text field to a tree of tokens. Text that isn't Markdown,
// HTML included, stays in text tokens as typed.
export function parseInlineMarkdown(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let textStart = 0;
  let index = findConstructStart(text, 0);
  while (index !== -1) {
    const length = runLength(text, index);
    const construct = length === 0 ? parseLink(text, index) : parseSpan(text, index, length);
    if (construct) {
      if (index > textStart) tokens.push({ type: "text", text: text.slice(textStart, index) });
      tokens.push(construct.token);
      textStart = construct.end;
    }
    index = findConstructStart(text, construct ? construct.end : index + Math.max(length, 1));
  }
  if (textStart < text.length) tokens.push({ type: "text", text: text.slice(textStart) });
  return tokens;
}
