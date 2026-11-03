export type InlineToken =
  | { type: "text"; text: string }
  | { type: "strong"; children: InlineToken[] }
  | { type: "em"; children: InlineToken[] };

// The longest run of asterisks that can be a marker: `***` is bold and italic.
const MAX_MARKER_RUN = 3;

// The length of the run of asterisks at `index`.
function runLength(text: string, index: number): number {
  let end = index;
  while (text.charAt(end) === "*") end += 1;
  return end - index;
}

// The end of the first run at or after `from` that closes a marker of `size` asterisks: it follows
// non-space text and is that long, or `***`, which closes either marker. -1 if there is none.
function findCloserEnd(text: string, from: number, size: number): number {
  let index = text.indexOf("*", from);
  while (index !== -1) {
    const length = runLength(text, index);
    if (/\S/.test(text.charAt(index - 1)) && (length === size || length === MAX_MARKER_RUN)) return index + length;
    index = text.indexOf("*", index + length);
  }
  return -1;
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
  let index = text.indexOf("*");
  while (index !== -1) {
    const length = runLength(text, index);
    const span = parseSpan(text, index, length);
    if (span) {
      if (index > textStart) tokens.push({ type: "text", text: text.slice(textStart, index) });
      tokens.push(span.token);
      textStart = span.end;
    }
    index = text.indexOf("*", span ? span.end : index + length);
  }
  if (textStart < text.length) tokens.push({ type: "text", text: text.slice(textStart) });
  return tokens;
}
