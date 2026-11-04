import { isSafeLinkUrl } from "./resume-schema.ts";

export type InlineToken =
  | { type: "text"; text: string }
  | { type: "strong"; children: InlineToken[] }
  | { type: "em"; children: InlineToken[] }
  | { type: "link"; href: string; children: InlineToken[] };

// The longest run of asterisks that can be a marker: `***` is bold and italic.
const MAX_MARKER_RUN = 3;

// `[text](url)`. The text has no brackets, so a link can't hold another link. The parentheses in
// the url come in pairs, so `/a_(b)` keeps its closing one.
const LINK_SOURCE = /^\[([^[\]]*)\]\(((?:[^()]|\([^()]*\))*)\)/;

// Whitespace and control characters, which a url can't hold. `new URL` would drop some of them.
const URL_BREAKING_CHARACTER = /[\s\u0000-\u001f\u007f]/;

const PUNCTUATION = /[\p{P}\p{S}]/u;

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

// The `[text](url)` source at `start`, if there is one, and where it ends.
function matchLinkSource(text: string, start: number): { label: string; href: string; end: number } | undefined {
  const match = LINK_SOURCE.exec(text.slice(start));
  if (!match) return undefined;
  const [whole, label, href] = match;
  return { label, href, end: start + whole.length };
}

// Whether a url can be a link: it parses as absolute, so it has a scheme, that scheme is http, https
// or mailto, and it goes somewhere, so `mailto:?` doesn't count.
function isLinkUrl(href: string): boolean {
  if (URL_BREAKING_CHARACTER.test(href) || !isSafeLinkUrl(href)) return false;
  try {
    const url = new URL(href);
    return url.hostname !== "" || url.pathname !== "";
  } catch {
    return false;
  }
}

// Whether a run of asterisks wraps the character on its `inner` side, given the one on its `outer`
// side: CommonMark's flanking rule. Before punctuation, the run also needs space or punctuation
// outside it, so the asterisks in `A*, D*` stay as typed. "" is the edge of the text, which counts
// as space.
function flanks(inner: string, outer: string): boolean {
  if (inner === "" || /\s/.test(inner)) return false;
  return !PUNCTUATION.test(inner) || outer === "" || /\s/.test(outer) || PUNCTUATION.test(outer);
}

// The end of the first run at or after `from` that closes a marker of `size` asterisks: it flanks the
// text before it and is that long, or `***`, which closes either marker. -1 if there is none, which
// `noCloser` remembers: a later scan of the same text can't find one either, so unclosed markers
// don't each rescan the rest of it.
// Link source is skipped whole, so the asterisks in its text or url close nothing outside it.
function findCloserEnd(text: string, from: number, size: number, noCloser: Set<number>): number {
  if (noCloser.has(size)) return -1;
  let index = findConstructStart(text, from);
  while (index !== -1) {
    const length = runLength(text, index);
    if (length === 0) {
      index = findConstructStart(text, matchLinkSource(text, index)?.end ?? index + 1);
    } else {
      const closes = length === size || length === MAX_MARKER_RUN;
      if (closes && flanks(text.charAt(index - 1), text.charAt(index + length))) return index + length;
      index = findConstructStart(text, index + length);
    }
  }
  noCloser.add(size);
  return -1;
}

// The link source at `start`, and where it ends. A link's text can hold bold and italic. Source that
// makes no link, for blank text or a url that can't be one, has no token: it stays text, with nothing
// parsed inside it.
function parseLink(text: string, start: number): { token?: InlineToken; end: number } | undefined {
  const source = matchLinkSource(text, start);
  if (!source) return undefined;
  if (source.label.trim() === "" || !isLinkUrl(source.href)) return { end: source.end };
  return { token: { type: "link", href: source.href, children: parseInlineMarkdown(source.label) }, end: source.end };
}

// The bold or italic span opened by the run of `length` asterisks at `start`, and where it ends.
// A marker has to flank the text it wraps, so a run before a space opens nothing.
function parseSpan(
  text: string,
  start: number,
  length: number,
  noCloser: Set<number>,
): { token: InlineToken; end: number } | undefined {
  const contentStart = start + length;
  if (length > MAX_MARKER_RUN || !flanks(text.charAt(contentStart), text.charAt(start - 1))) return undefined;
  const strongEnd = length === 1 ? -1 : findCloserEnd(text, contentStart, 2, noCloser);
  const emEnd = length === 2 ? -1 : findCloserEnd(text, contentStart, 1, noCloser);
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
  const noCloser = new Set<number>();
  let textStart = 0;
  let index = findConstructStart(text, 0);
  while (index !== -1) {
    const length = runLength(text, index);
    const construct = length === 0 ? parseLink(text, index) : parseSpan(text, index, length, noCloser);
    if (construct?.token) {
      if (index > textStart) tokens.push({ type: "text", text: text.slice(textStart, index) });
      tokens.push(construct.token);
      textStart = construct.end;
    }
    index = findConstructStart(text, construct ? construct.end : index + Math.max(length, 1));
  }
  if (textStart < text.length) tokens.push({ type: "text", text: text.slice(textStart) });
  return tokens;
}
