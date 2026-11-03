---
ticket: myjq48fymvn5wvbt
branch: myjq48fymvn5wvbt-render-limited-markdown-in-free-text-fields
base: main
---

# Render limited Markdown in free-text fields

## What changed

The Harvard template's summary and experience bullets now render `**bold**`, `*italic*` and `[text](url)`. Everything else, HTML included, shows as typed. Other fields (skills, education, references, header) still show their text as typed, and stored resume text keeps its markers.

## Why it's built this way

- The parser returns a token tree and React renders it, so no text ever reaches the page as HTML. This follows the split between `lib/header-links.ts` and `harvard-header.tsx`.
- Links need an explicit `http`, `https` or `mailto` scheme. Header links accept `github.com`, but here `[x](github.com)` stays literal, because the ticket allows only those three schemes.
- A well-formed link that is rejected shows its whole source as typed, with no emphasis parsed inside it, so `[x](javascript:*a*)` keeps its asterisks.
- Markers must touch non-space text, so `2 * 3 * 4` stays literal.
- The component adds no wrapper element, so plain text keeps the markup it had.

## Key files

- `lib/inline-markdown.ts`: `parseInlineMarkdown`, the parser and the link allow-list.
- `components/harvard-template/harvard-inline-markdown.tsx`: renders tokens to `strong`, `em` and `a`.

## Watch out for

- Parsing is about quadratic on many unclosed markers, and the schema has no length cap: `"*a "` repeated took about 1.7 s at 16 KB and 5.3 s at 30 KB. Normal text is fast. Skipping rescans for a marker size known to have no closer, or capping the parsed length, would fix it.
- Link source with two levels of parentheses isn't link-shaped, so emphasis parses inside it: `[x](javascript:*a*((1)))` loses its asterisks. It still makes no link.
- `[x](https://a.com\u0001)` and `[x](https:evil)` become links. The scheme stays http or https.
- `***a*` gives an italic `**a`, and `**a***` gives a bold `a*`. CommonMark would keep the extra asterisks outside the span.
- Don't put a `style` attribute on the new elements: Paged.js hides styled elements (see `lib/release-tall-blocks.ts`).
- Links open in a new tab, which hides the builder tab. The preview doesn't re-split while its tab is hidden and catches up on return.
