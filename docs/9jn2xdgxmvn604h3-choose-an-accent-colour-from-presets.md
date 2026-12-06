---
ticket: 9jn2xdgxmvn604h3
branch: 9jn2xdgxmvn604h3-choose-an-accent-colour-from-presets
base: main
---

# Choose an accent colour from presets

## What changed

The preset swatches in the "Style · Accent colour" card now set `settings.accentColor` through the store's existing `updateSettings` action. The pressed swatch and the hex field follow the stored colour, so a choice survives a reload, and the preview's name, headings and rules take the colour while body text stays black. Custom and typing in the hex field still do nothing. `lib/contrast.ts` adds `contrastRatio(a, b)`, a WCAG contrast helper, and a test checks every preset reaches 4.5:1 against white.

## Why it's built this way

- It follows `builder-summary-editor.tsx`: `BuilderAccentColorEditor` is a small client wrapper that reads the store with narrow selectors, renders nothing until the saved resume has loaded, and passes values and actions to the unchanged `AccentColorEditorCard`. Editor cards can't import the store (see `.claude/rules/editor-components.md`).
- No store or schema change was needed: `settings.accentColor` and `updateSettings` already existed, and the Harvard template already reads `--resume-accent`.
- `contrastRatio` sits in `lib/` on its own, so the custom-colour ticket can use it for its warning.

## Key files

- `components/builder/builder-accent-color-editor.tsx`: the wiring; `onCustom` and `onHexChange` are still no-ops.
- `lib/contrast.ts`: `contrastRatio`, tested in `lib/contrast.test.ts`.
- `components/builder/builder-frame.test.ts`: the preset, reload, keyboard and same-markup tests, with an `accentSwatch(container, name)` helper.

## Watch out for

- `contrastRatio` expects a valid `#rrggbb`. Short hex (`#abc`) or junk gives `NaN`, so validate typed hex before calling it.
- Choosing the swatch that is already stored (in any letter case) does nothing, because any store update re-splits the whole Paged.js preview and schedules an autosave.
- A non-preset accent (for example from an imported file) shows Custom as selected, but Custom and the hex field do nothing yet. Choosing a preset replaces that colour for good, with no way back short of importing the file again.
- The wrapper passes the stored colour as `hexText`. The custom-colour ticket needs a draft state for the field, so a half-typed value doesn't overwrite or get overwritten by the stored one.
- jsdom doesn't turn Enter or Space into a click, so the keyboard test checks that swatches are focusable native buttons and activates them with `click()`.
