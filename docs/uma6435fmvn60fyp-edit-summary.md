---
ticket: uma6435fmvn60fyp
branch: uma6435fmvn60fyp-edit-summary
base: main
---

# Edit the summary

## What changed

The Summary card's field now reads from and writes to `resume.summary.text`. Typing updates the preview with Markdown applied (`**bold**`, `*italic*`, links) and is autosaved, and a reload shows the saved text. An empty or whitespace-only summary hides the section in the preview. The field still shows the design's single row, but grows to fit its text (up to a cap) while it has focus and collapses again on blur.

## Why it's built this way

- Follows the header-fields wiring: a small client container, `BuilderSummaryEditor` in `components/builder/`, with narrow store selectors and the existing `updateSummary` action. The presentational `SummaryEditorCard` is unchanged and still has no store import.
- The preview's Markdown rendering and empty-section hiding already existed (`HarvardInlineMarkdown`, `hasContent.summary` in `lib/resume-sections.ts`), so this branch only adds tests for them through the builder.
- Before hydration the container renders `null`, not a placeholder: the Header card's container already shows the Editor pane's one "Loading resume editor" status, and a second one would be announced twice.
- The grow is CSS only: `focus:` variants on `TextAreaField` (`field-sizing-content`, `h-auto`, `max-h-48`, `whitespace-pre-wrap`, `overflow-y-auto`). `rows={1}` and the card's DOM stay as built, so AC "markup unchanged" holds. A JS `scrollHeight` resize was rejected because it would need a ref prop on the card.
- Newlines are allowed and stored as typed. The preview puts the summary in one paragraph, so a newline shows as a space there.

## Key files

- `components/builder/builder-summary-editor.tsx`: the container; toggle and move handlers are the seams for the visibility and reorder tickets.
- `components/editor/editor-text-area.tsx`: the focus-grow classes.
- `components/builder/builder-frame.test.ts`: typing, empty, reload and same-markup tests for the Summary card.

## Watch out for

- `onToggleVisible` and `onMoveSection` are still no-ops (Toggle section visibility; Reorder the middle sections).
- The Summary container relies on the Header container for the loading status. If the Header card ever becomes optional or moves, give the Summary its own placeholder.
- Browsers without `field-sizing: content` (older Firefox and Safari) keep the field one row tall on focus; it scrolls instead of growing. jsdom does no layout, so tests only check the classes; check the grow by eye.
- The dead `text-ellipsis` class is still on the textarea.
- The grow class test lives in `editor-summary-card.test.ts`; `editor-text-area.tsx` has no co-located test, so changing it alone selects no branch test.
