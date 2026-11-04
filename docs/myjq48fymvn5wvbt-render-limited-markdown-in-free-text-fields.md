---
ticket: myjq48fymvn5wvbt
branch: myjq48fymvn5wvbt-render-limited-markdown-in-free-text-fields
base: main
---

# Render limited Markdown in free-text fields

## What changed

The Harvard template's summary and experience bullets now render `**bold**`, `*italic*` and `[text](url)`. Everything else, HTML included, shows as typed. Other fields (skills, education, references, header) still show their text as typed, and stored resume text keeps its markers.

Header links typed without their `//` now work: `https:a.com`, `https:/a.com` and `https:\a.com` link to `https://a.com` and show `a.com`. Before, a browser resolved them against the page, so the link went to a missing page on the app's own site.

## Why it's built this way

- The parser returns a token tree and React renders it, so no text ever reaches the page as HTML. This follows the split between `lib/header-links.ts` and `harvard-header.tsx`.
- Links need an explicit `http`, `https` or `mailto` scheme. Header links accept `github.com`, but here `[x](github.com)` stays literal, because the ticket allows only those three schemes.
- A web url missing its `//` is repaired in the header but stays literal in free text. The header already completes what's typed in a url field, while literal text in a bullet shows the user the typo.
- A well-formed link that is rejected shows its whole source as typed, with no emphasis parsed inside it, so `[x](javascript:*a*)` keeps its asterisks.
- Markers follow CommonMark's flanking rule, so `2 * 3 * 4` and `A*, D*` stay literal.
- A link url has to parse with `new URL` and go somewhere, with no whitespace or control characters, so `[x](https://?)` and `[x](mailto:?)` stay literal.
- The component adds no wrapper element, so plain text keeps the markup it had.

## Key files

- `lib/inline-markdown.ts`: `parseInlineMarkdown`, the parser and the link allow-list.
- `components/harvard-template/harvard-inline-markdown.tsx`: renders tokens to `strong`, `em` and `HarvardLink`.
- `components/harvard-template/harvard-link.tsx`: the link element, shared with the header's links.
- `lib/header-links.ts`: `linkHref` and `linkText`, which repair a header link's missing `//` at render time. The stored url stays as typed.

## Watch out for

- There are no escapes, and asterisks between word characters still pair up, so `5*3 and 4*2` gets italics and can only be reworded. CommonMark does the same without an escape. The follow-up ticket adds them.
- The flanking rule also means `**Bold:**text` stays literal, because the closer sits between punctuation and a word.
- Parsing remembers, per text, the marker sizes that have no closer, so unclosed markers don't rescan. That only holds for one string, so don't share the set between parses.
- Link source with two levels of parentheses or brackets in its text isn't link-shaped, so it stays literal and emphasis parses inside it: `[x](javascript:*a*((1)))` loses its asterisks. It still makes no link. The follow-up ticket covers this too.
- `[x](https:a.com)` stays literal. `new URL` reads it as `https://a.com/`, but a browser resolves it against the page, so an http or https url needs its `//`.
- `***a*` gives an italic `**a`, `**a***` a bold `a*`, `*a***` an italic `a**` and `***a b**` a bold `*a b`. CommonMark would keep the extra asterisks outside the span. Nesting like `*a **b***` needs them passed to the inner parse, so fixing this takes CommonMark's delimiter stack, not a different slice size.
- Don't put a `style` attribute on the new elements: Paged.js hides styled elements (see `lib/release-tall-blocks.ts`).
- Links open in a new tab, which hides the builder tab. The preview doesn't re-split while its tab is hidden and catches up on return.
