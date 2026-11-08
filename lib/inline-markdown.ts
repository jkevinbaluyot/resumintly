import { isSafeLinkUrl } from "./resume-schema.ts";

export type InlineToken =
  | { type: "text"; text: string }
  | { type: "strong"; children: InlineToken[] }
  | { type: "em"; children: InlineToken[] }
  | { type: "link"; href: string; children: InlineToken[] };

// What parsing a construct gives: where to carry on from, and a token if the source made one.
type ParsedConstruct = { token?: InlineToken; end: number };

// The longest run of asterisks that can be a marker: `***` is bold and italic.
const MAX_MARKER_RUN = 3;

// A backslash before a character that would otherwise be Markdown: the character shows as typed.
// A backslash before anything else is just a backslash.
const ESCAPE = /\\([\\*[\]])/g;

// Whitespace and control characters, which a url can't hold. `new URL` would drop some of them.
const URL_BREAKING_CHARACTER = /[\s\u0000-\u001f\u007f]/;

// An http or https url without `//`. `new URL` reads `https:a.com` as `https://a.com/`, but a browser
// resolves it against the page when the page has the same scheme, so the link stays on the app's site.
const WEB_URL_WITHOUT_SLASHES = /^https?:(?!\/\/)/i;

const PUNCTUATION = /[\p{P}\p{S}]/u;

// One character next to a marker that is whitespace, or "", the edge of the text, which counts as space.
const SPACE_OR_EDGE = /^\s*$/;

// An escape, a run of asterisks or the `[` of a link. `nextConstruct` sets `lastIndex` before every use.
const CONSTRUCT = /\\[\\*[\]]|\*+|\[/g;

// The first construct at or after `from`, if there is one: its index and its run of asterisks, which
// is 0 for a `[`. Escapes are skipped, so they never open or close anything.
function nextConstruct(text: string, from: number): { index: number; run: number } | null {
  CONSTRUCT.lastIndex = from;
  let match = CONSTRUCT.exec(text);
  while (match?.[0].startsWith("\\")) match = CONSTRUCT.exec(text);
  return match && { index: match.index, run: match[0] === "[" ? 0 : match[0].length };
}

function unescape(text: string): string {
  return text.replace(ESCAPE, "$1");
}

// Where each bracket and parenthesis closes, found in one pass so that no `[` or `(` rescans the text
// after it.
type LinkScan = {
  // For a `[` at an index, the index of its matching `]`, or -1. Escaped brackets don't count.
  bracketEnd: Int32Array;
  // For a `(` at an index, the index of its matching `)`, or -1.
  parenEnd: Int32Array;
  // At an index, how many `[` before it start a `[text](url)` shape.
  shapesBefore: Int32Array;
};

// Pairs brackets and parentheses with stacks. A backslash takes the next character with it for
// brackets, so `\]` closes nothing. A url has no escapes: its parentheses come in pairs, so
// `/a_(b)` keeps its closing one.
function scanLinks(text: string): LinkScan {
  const bracketEnd = new Int32Array(text.length).fill(-1);
  const parenEnd = new Int32Array(text.length).fill(-1);
  const shapesBefore = new Int32Array(text.length + 1);
  if (!text.includes("[")) return { bracketEnd, parenEnd, shapesBefore };
  const openBrackets: number[] = [];
  const openParens: number[] = [];
  let escaped = false;
  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (character === "(") {
      openParens.push(index);
    } else if (character === ")") {
      const open = openParens.pop();
      if (open !== undefined) parenEnd[open] = index;
    }
    if (escaped) {
      escaped = false;
    } else if (character === "\\") {
      escaped = true;
    } else if (character === "[") {
      openBrackets.push(index);
    } else if (character === "]") {
      const open = openBrackets.pop();
      if (open !== undefined) bracketEnd[open] = index;
    }
  }
  for (let index = 0; index < text.length; index++) {
    const close = bracketEnd[index];
    const isShape = text[index] === "[" && close >= 0 && text[close + 1] === "(" && parenEnd[close + 1] >= 0;
    shapesBefore[index + 1] = shapesBefore[index] + (isShape ? 1 : 0);
  }
  return { bracketEnd, parenEnd, shapesBefore };
}

// The `[text](url)` source at `start`, if there is one, and where it ends. The text can hold balanced
// brackets but not another link: such a source is none, so the inner link can still form.
function matchLinkSource(
  text: string,
  start: number,
  links: LinkScan,
): { label: string; href: string; end: number } | undefined {
  const close = links.bracketEnd[start];
  if (close < 0 || text[close + 1] !== "(") return undefined;
  const urlEnd = links.parenEnd[close + 1];
  if (urlEnd < 0 || links.shapesBefore[close] - links.shapesBefore[start + 1] > 0) return undefined;
  return { label: text.slice(start + 1, close), href: text.slice(close + 2, urlEnd), end: urlEnd + 1 };
}

// Whether a url can be a link: it parses as absolute, so it has a scheme, that scheme is http, https
// or mailto, and it goes somewhere. An http or https url always has a path of at least `/`, so only
// `mailto:?` and the like have an empty one.
function isLinkUrl(href: string): boolean {
  if (URL_BREAKING_CHARACTER.test(href) || !isSafeLinkUrl(href) || WEB_URL_WITHOUT_SLASHES.test(href)) return false;
  try {
    return new URL(href).pathname !== "";
  } catch {
    return false;
  }
}

// The whole character starting at `index`, or "" past the end of the text. An emoji takes two UTF-16
// units, and half of one wouldn't match `PUNCTUATION`.
function characterAt(text: string, index: number): string {
  const codePoint = text.codePointAt(index);
  return codePoint === undefined ? "" : String.fromCodePoint(codePoint);
}

// The whole character ending just before `index`, or "" at the start of the text.
function characterBefore(text: string, index: number): string {
  return Array.from(text.slice(Math.max(0, index - 2), index)).at(-1) ?? "";
}

// Whether a run of asterisks wraps the character on its `inner` side, given the one on its `outer`
// side: CommonMark's flanking rule. Before punctuation, the run also needs space or punctuation
// outside it, so the asterisks in `A*, D*` stay as typed.
function flanks(inner: string, outer: string): boolean {
  if (SPACE_OR_EDGE.test(inner)) return false;
  return !PUNCTUATION.test(inner) || SPACE_OR_EDGE.test(outer) || PUNCTUATION.test(outer);
}

// The end of the first run at or after `from` that closes a marker of `size` asterisks: it flanks the
// text before it and is that long, or `***`, which closes either marker. -1 if there is none, which
// `noCloser` remembers: a later scan of the same text can't find one either, so unclosed markers
// don't each rescan the rest of it.
// Link source is skipped whole, so the asterisks in its text or url close nothing outside it.
function findCloserEnd(
  text: string,
  from: number,
  size: number,
  noCloser: Set<number>,
  links: LinkScan,
): number {
  if (noCloser.has(size)) return -1;
  let next = nextConstruct(text, from);
  while (next) {
    const { index, run } = next;
    const closes = run === size || run === MAX_MARKER_RUN;
    if (closes && flanks(characterBefore(text, index), characterAt(text, index + run))) return index + run;
    next = nextConstruct(text, run === 0 ? (matchLinkSource(text, index, links)?.end ?? index + 1) : index + run);
  }
  noCloser.add(size);
  return -1;
}

// The link source at `start`. A link's text can hold bold and italic. Source that makes no link, for
// blank text or a url that can't be one, is a text token of the source as typed: nothing is parsed or
// unescaped inside it.
function parseLink(text: string, start: number, links: LinkScan): ParsedConstruct {
  const source = matchLinkSource(text, start, links);
  if (!source) return { end: start + 1 };
  if (source.label.trim() === "" || !isLinkUrl(source.href)) {
    return { token: { type: "text", text: text.slice(start, source.end) }, end: source.end };
  }
  return { token: { type: "link", href: source.href, children: parseInlineMarkdown(source.label) }, end: source.end };
}

// The bold or italic span opened by the run of asterisks at `start`. A marker has to flank the text
// it wraps, so a run before a space opens nothing.
function parseSpan(
  text: string,
  start: number,
  run: number,
  noCloser: Set<number>,
  links: LinkScan,
): ParsedConstruct {
  const contentStart = start + run;
  if (run > MAX_MARKER_RUN || !flanks(characterAt(text, contentStart), characterBefore(text, start))) {
    return { end: contentStart };
  }
  const strongEnd = run === 1 ? -1 : findCloserEnd(text, contentStart, 2, noCloser, links);
  const emEnd = run === 2 ? -1 : findCloserEnd(text, contentStart, 1, noCloser, links);
  if (strongEnd === -1 && emEnd === -1) return { end: contentStart };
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
  // Adjacent text joins into one token: unescaped, except rejected link source, which stays as typed.
  // Pieces are joined once, so a long run of rejected sources doesn't concatenate quadratically.
  let pieces: string[] = [];
  const flushText = () => {
    if (pieces.length > 0) tokens.push({ type: "text", text: pieces.join("") });
    pieces = [];
  };
  const noCloser = new Set<number>();
  const links = scanLinks(text);
  let textStart = 0;
  let next = nextConstruct(text, 0);
  while (next) {
    const { index, run } = next;
    const { token, end } = run === 0 ? parseLink(text, index, links) : parseSpan(text, index, run, noCloser, links);
    if (token) {
      if (index > textStart) pieces.push(unescape(text.slice(textStart, index)));
      if (token.type === "text") {
        pieces.push(token.text);
      } else {
        flushText();
        tokens.push(token);
      }
      textStart = end;
    }
    next = nextConstruct(text, end);
  }
  if (textStart < text.length) pieces.push(unescape(text.slice(textStart)));
  flushText();
  return tokens;
}
