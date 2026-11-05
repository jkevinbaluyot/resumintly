---
ticket: ldmnadubmvrs3agu
branch: ldmnadubmvrs3agu-build-header-editor-card-ui-dummy-data
base: main
---

# Build the Header editor card UI with dummy data

## What changed

The builder's Editor pane now shows the Header card from a fixture: four labelled fields, a "City-level" hint, the Links list and an "Add link" button. The card is presentational. It takes `header` and event props, and the frame passes no-ops, so typing or clicking changes nothing yet. `SectionCard`, `TextField`, `EditorInput`, `ListRow` and `AddButton` in `components/editor/` are the shared parts for later cards.

## Why it's built this way

- Follows the preview toolbar pattern: data and event props, lucide icons, `aria-label` on icon buttons, and a fixture in `lib/`.
- `lib/editor-fixture.ts` is separate from `lib/builder-fixture.ts` and derives its values from `exampleResume.header`.
- Link inputs have `aria-label="Link 1 URL"` inside a group labelled by the visible "Links" text, because the design shows no label per row.
- Link inputs are `type="text"`, because stored URLs have no scheme and a url input treats them as invalid. `inputMode`, `autoCapitalize`, `autoCorrect` and `spellCheck` restore the URL input hints.
- The "City-level" hint uses `text-muted`, because `text-subtle` at `text-xs` on the card is 3.93:1, below AA.
- The drag handle is a decorative icon, not a button, because it has no event or behaviour yet. A button would be a dead keyboard stop.
- Up and down stay enabled on the first and last rows; the reorder ticket decides whether to disable them.
- The Editor pane opens with a screen-reader-only `h1`, "Resume editor", so the cards' `h2` titles are in heading order.

## Key files

- `components/editor/editor-header-card.tsx`: the card, and the template for later editor cards.
- `components/editor/editor-list-row.tsx`: handle, content slot, up/down and remove, named from `itemName`.
- `components/editor/editor-input.tsx`: the shared input styling, including the focus ring.
- `lib/editor-fixture.ts`: the props and event types, plus the design, no-links and long-URL fixtures.
- `components/builder/builder-frame.tsx`: where the card is placed with no-op handlers.

## Watch out for

- The card shows the fixture whatever the store holds. After Delete, the preview empties while the card still shows the example values. Don't release before the binding tickets land.
- `onLinkChange` passes raw values. The binding ticket must apply `isSafeLinkUrl` (`.claude/rules/state-and-data.md`).
- `/builder` has two `h1`s once the preview renders: "Resume editor" and the resume name. This is not decided yet.
- `builder-frame.test.ts` and `editor-header-card.test.ts` load the whole `components/editor/` folder, but other tests list components by base name. A new component may need adding to those lists.
- Tests on controlled inputs need the native value setter and a bubbling `input` event.
- Known differences from the design:
  - The remove icon is `size-4`, larger than the design's; `size-3.5` would match.
  - The title is `text-lg`, about 18px against 17px.
  - Field text is `text-sm` against about 13px; badge and hint are `text-xs` against about 11px.
  - The card radius is 24px against about 20px.
  - Accent and surface use the repo tokens.
- Only the default fixture is on `/builder`. The no-links and long-URL variants aren't rendered on any route, so re-checking them needs a temporary one.
