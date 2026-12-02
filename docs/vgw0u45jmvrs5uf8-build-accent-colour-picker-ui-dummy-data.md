---
ticket: vgw0u45jmvrs5uf8
branch: vgw0u45jmvrs5uf8-build-accent-colour-picker-ui-dummy-data
base: main
---

# Build the accent colour picker UI with dummy data

## What changed

The builder's Editor pane ends with a "Style · Accent colour" card, under References, drawn from a fixture. It has a palette icon, the caption "Name, headings and rules", six swatches (Black, Navy, Burgundy, Forest, Slate and a rainbow Custom) and a hex field. Each swatch is a `<button aria-pressed>` named by its label, and the pressed one gets a thicker, lighter ring. On `/builder` every handler is a no-op, so nothing changes the resume's accent colour yet.

## Why it's built this way

- It follows the other dummy-data cards: a presentational component that takes data and event props (`onSelectPreset(hex)`, `onCustom()`, `onHexChange(text)`), with its types and fixtures (`navy`, `custom`) in `lib/editor-fixture.ts`.
- The presets are one constant, `ACCENT_PRESETS` in `lib/accent-presets.ts`, so the behaviour tickets can reuse it. `lib/editor-fixture.ts` re-exports it because editor components may not import other `lib/` modules.
- The title row is written by hand, not built from `SectionCard`. Every `SectionCard` variant has a drag handle or a lock, and adding a plain variant to its union type would touch every caller.
- Custom is pressed whenever `selected` matches no preset. The match ignores letter case, because the schema accepts lowercase hex.
- Swatch fills come from props as inline `style`. The rainbow is the static `bg-rainbow` utility in `app/globals.css`.
- The fixture shows `#1F3A5F` (the Navy preset and the example resume's colour), not the `#1F3A68` in the design image, as the ticket decided.

## Key files

- `components/editor/editor-accent-color-card.tsx`: the card.
- `lib/accent-presets.ts`: `ACCENT_PRESETS` and `AccentPreset`.
- `lib/editor-fixture.ts`: `AccentColorEditorProps`, `AccentColorEditorEvents`, `AccentColorEditorData` and `accentColorEditorFixtures`.
- `components/builder/builder-frame.tsx`: where the card is mounted with no-op handlers.

## Watch out for

- The hex field hands raw text to `onHexChange`, with no `maxLength` or pattern. The behaviour ticket must check and normalise it before storing it, since the stored `accentColor` must pass the schema. Partial input such as `#12` shows Custom as pressed.
- The `ACCENT_PRESETS` test lives in `lib/editor-fixture.test.ts`, not in a test file next to `lib/accent-presets.ts`, so a change to that file alone selects no test.
- The design's rainbow looks a little softer than the full-saturation conic gradient used, and its hex text is slightly larger than `EditorInput`'s `text-sm`.
- `builder-frame.test.ts` takes the section cards as `slice(1, -2)` of the pane's headings, because the References and Style cards come last.
