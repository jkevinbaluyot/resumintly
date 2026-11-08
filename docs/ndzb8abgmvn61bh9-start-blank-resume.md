---
ticket: ndzb8abgmvn61bh9
branch: ndzb8abgmvn61bh9-start-blank-resume
base: main
---

# Start a blank resume

## What changed

"Start blank" in the builder header's More menu opens `BuilderStartBlankDialog` ("Start a blank resume?"). Confirming calls the store's new `startBlank()` action, which replaces the resume with `createEmptyResume()`, keeps the current accent colour and saves at once. Cancel and Escape leave the resume and its saved copy unchanged. Whichever way the dialog closes, focus goes to the More button.

## Why it's built this way

- This follows the delete dialog wiring: `startBlankOpen` state in `builder-frame.tsx`, and a presentational dialog on `ConfirmDialog` that only uses `dialogDangerAction`. The header markup is untouched.
- `startBlank` sits next to `clearResume` and also calls `storage.flush()`, so the empty resume is saved straight away and replaces any pending autosave of the old one. Unlike `clearResume`, it leaves `resume:recovery` alone, and the user stays in the builder.
- Native `close()` hands focus back to the Start blank item, but by then that item is hidden along with its popover menu, so focus would fall to the page. An effect in `builder-frame.tsx` moves focus to the More button once the dialog closes. It finds that button with a DOM selector, because the ticket forbids changing the menu markup.

## Key files

- `lib/resume-store.ts`: the `startBlank` action
- `components/builder/builder-start-blank-dialog.tsx`: the dialog's copy and actions
- `components/builder/builder-frame.tsx`: opens and closes the dialog, confirms it and returns focus to More
- `components/builder/builder-frame.test.ts`: the `dialogNamed`, `clickStartBlank` and `moreButton` helpers. The frame now has two `<dialog>`s, so look a dialog up by its title.

## Watch out for

- The editor pane still renders `headerEditorFixture` with no-op handlers, so after Start blank only the preview and the stored resume show the empty resume. The editor follows once a later ticket wires it to the store.
- `builder-frame.tsx` finds the More button with `header button[popovertarget]:not([popovertargetaction])`. A second popover trigger in the header would break this. When a ticket changes the header markup, expose a ref or an id for More instead.
- jsdom neither hides popovers nor restores focus on `close()`, so the focus tests only guard the effect. Check real focus behaviour in Chromium by keyboard.
- A menu item inside a popover that opens a modal dialog loses focus when the dialog closes. Any new item like it needs the same handling.
