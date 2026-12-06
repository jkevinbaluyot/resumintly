---
ticket: a7fq9xyfmvn60ra2
branch: a7fq9xyfmvn60ra2-choose-custom-accent-colour-contrast-warning
base: 9jn2xdgxmvn604h3-choose-an-accent-colour-from-presets
---

# Choose a custom accent colour with a contrast warning

## What changed

The accent colour card's Custom swatch now opens the browser's colour picker, and its hex field works in both directions. A valid `#rrggbb`, typed or picked, is stored in upper case and the preview follows. Any other text stays in the field as a draft with an error under it, and is never stored. A stored colour below 4.5:1 contrast against white shows a warning under the field, but it is still stored: the warning never blocks.

## Why it's built this way

- It follows the header link warning (`lib/link-warning.ts`). A pure helper in `lib/accent-color.ts` provides `isHexColor` and `accentContrastWarning`, which uses `contrastRatio` from `lib/contrast.ts`. The card gets optional `hexError` and `hexWarning` text props and shows one `<p>` with `aria-describedby`, plus `aria-invalid` for an error only. Editor cards can't import `lib/` helpers, so `BuilderAccentColorEditor` works out the messages.
- `isHexColor` reuses `HEX_COLOR_PATTERN`, now exported from `lib/resume-schema.ts`, so the field accepts exactly what the schema accepts. `updateSettings` doesn't validate, so the wrapper is the only guard against storing a bad hex.
- The native `<input type="color">` sits outside the card, hidden with `sr-only` and kept off the Tab order. The card keeps its markup, which tests compare. Custom calls `showPicker()` when the browser has it, and `click()` otherwise. The picker and the hex field share the wrapper's `chooseHex` handler.
- The error and the warning both use `text-danger`, the only message token there is. The user chose upper-case storage and this style.

## Key files

- `components/builder/builder-accent-color-editor.tsx`: the draft, the picker and the message wiring.
- `lib/accent-color.ts`: hex validation, the warning check and the message text.
- `components/editor/editor-accent-color-card.tsx`: the message `<p>` under the swatch row.

## Watch out for

- The draft is not reset when the resume is replaced elsewhere (import, undoing an import, starting blank). A leftover invalid draft keeps its text and error over the new stored colour. Keying the editor on the store's `replacements` in `builder-frame.tsx`, as the Education, Experience and References editors are, would fix it.
- `showPicker()` can throw (`NotAllowedError`, `InvalidStateError`), and nothing catches it. jsdom has no `showPicker`, so the `click()` fallback is untested, and so is where the native popup opens next to the hidden input.
- The message id is `-hex-error` even when it holds the warning.
- Tests drive the colour input by setting its value and firing `input`; a real picker can't be opened in jsdom.
