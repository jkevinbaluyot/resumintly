---
ticket: z30jnch6mvn5ybev
branch: z30jnch6mvn5ybev-edit-header-links
base: main
---

# Edit the header links

## What changed

The Header card's link rows are wired to the resume store. "+ Add link" appends a blank link with a new id, the × button removes it from the editor and the preview, and the URL is stored exactly as typed (`github.com/x` stays `github.com/x`). Each row has an optional label input under the URL. A URL that looks wrong (`not a url`) gets a warning under the field but is still saved. A URL the store refuses (an unsafe scheme) stays in the input as a draft, with a warning that it can't be saved.

## Why it's built this way

- Follows the header fields wiring: store actions `addLink`, `updateLink(id, patch)` and `removeLink` in `lib/resume-store.ts`, wired in the `BuilderHeaderEditor` container. The card stays presentational and has no store or `lib/` helper import.
- `updateLink` ignores a URL that fails `isSafeLinkUrl` (state-and-data rule), because a stored unsafe URL would fail validation on the next load and send the resume to recovery. The container therefore keeps the refused text as a per-link draft, so the input doesn't snap back.
- The warning check is a pure helper, `linkUrlWarning(url)` in `lib/link-warning.ts`. The container computes it and passes `linkWarnings` to the card, which renders it under the URL input with `aria-describedby`.
- `onLinkChange` takes `(id, patch)` with `label` and/or `url`, so one handler covers both inputs.

## Key files

- `lib/resume-store.ts`: `addLink`, `updateLink`, `removeLink`.
- `lib/link-warning.ts`: the warn-but-don't-block URL check and its messages.
- `components/builder/builder-header-editor.tsx`: wiring, drafts for refused URLs, warnings.
- `components/editor/editor-header-card.tsx`: label input and warning in the link row.

## Watch out for

- `onMoveLink` is still a no-op: reordering belongs to "Reorder header links with a sortable list".
- Drafts are keyed by link id and survive a resume replace. Typing `javascript:x` into an example link and then importing JSON that reuses the same id (`link-linkedin`, `link-github`) leaves the input showing the old draft while the preview shows the imported URL.
- A host:port URL without a scheme (`localhost:3000`, `example.com:8080/p`) parses as a scheme and is refused. The message doesn't yet suggest adding `https://`.
- The label input has an `aria-label` and placeholder but no visible caption. Clearing a label stores `label: ""`.
- No test covers a draft being dropped after remove then add.
