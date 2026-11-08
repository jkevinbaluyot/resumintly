---
ticket: mz2ykdy7mw0uys53
branch: mz2ykdy7mw0uys53-add-markdown-escapes-wider-link-shapes-free-text
base: main
---

# Add Markdown escapes and wider link shapes to free-text fields

## What changed

The summary and experience bullets now accept the backslash escapes `\*`, `\[`, `\]` and `\\`. An escaped character shows without its backslash and never opens or closes emphasis or a link. A backslash before any other character shows as typed, so `C:\Users` is unchanged.

Links now accept balanced brackets in their text (`[Paper [1]](https://a.com)`) and nested parentheses in their url (`https://a.com/a_(b_(c))`). Well-formed link source that is rejected keeps its asterisks at any nesting depth. An outer link whose text holds a link still gives way to the inner one. Stored resume text keeps its backslashes and markers.

## Why it's built this way

- Escapes are handled while parsing. The construct scan and the closer scan both treat an escape pair as one unit, so `findCloserEnd` and the link scan can't disagree about where a marker sits. Text tokens are unescaped only when they are emitted.
- The `LINK_SOURCE` regex is replaced by `scanLinks`. It makes one pass with a bracket stack and a parenthesis stack, and later lookups (`bracketEnd`, `parenEnd`, `shapesBefore`) cost O(1). Repeated `[` or `(` therefore never rescans the text. The "stays fast" tests cover those shapes.
- Rejected link source comes back from `parseLink` as a raw text token and is joined with the unescaped text around it. It shows exactly as typed, backslashes included.
- Hrefs are never unescaped, and `\(` and `\)` are not escapes. The ticket scoped escapes to four sequences.
- `URL_SCHEME` is now shared by `lib/resume-schema.ts` and `lib/header-links.ts`. It has no `g` flag, so sharing it carries no `lastIndex` state.
- `HarvardLink` already existed at the base. This branch only adds a test that the header and free-text anchors match.

## Key files

- `lib/inline-markdown.ts`: `parseInlineMarkdown`, `scanLinks`, `matchLinkSource` and the escape handling.
- `lib/resume-schema.ts`: `URL_SCHEME`.

## Watch out for

- `\\` now renders as one backslash. Saved text with `\*` changes appearance, though it already rendered wrongly before.
- Rejected link source and accepted hrefs keep their backslashes (`[x](https://a.com/\\)` gives href `https://a.com/\\`). This differs from CommonMark on purpose.
- `scanLinks` allocates three typed arrays the length of the text before it checks for `[`. It runs again for each nested span and label, which is O(n·depth), like the slicing it replaced. Moving the `[` check first would avoid the allocations.
- The spec's Content Rules (Obsidian vault) still need the escapes added. That isn't in this repo.
- The `noCloser` memo is valid for one string only. Don't share it between parses.
