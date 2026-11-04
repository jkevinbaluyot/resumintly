---
ticket: 0ovuyu6wmvytoqd5
branch: 0ovuyu6wmvytoqd5-handle-very-long-unbroken-text-in-paged-preview
base: main
---

# Handle very long unbroken text in the paged preview

## What changed

Unbroken text now splits across pages correctly: in Chrome, sizes up to 150,000 characters kept every character exactly once, with nothing out of sight and no "Layout repeated" error. A split that still leaves text lost, repeated or out of sight fails, so the unsplit resume shows and the toolbar hides its page counter until a later split succeeds. A word longer than a line now breaks across pages with no hyphen.

## Why it's built this way

There were two causes, both in Paged.js, each fixed by a handler in the preview:

- **Resume position:** Paged.js finds where a page broke by searching the source for the page's text, which matches too early in repeating text and among repeated text nodes such as the header's ` · ` separators. The next page then restarted too early, and could return to a break it had already seen. `correctBreakToken` finds the text from the element before it, or else works the offset out from the previous break.
- **Break hyphen:** Paged.js adds a hyphen after measuring the page. On a full last line, the hyphen and the line's last letter wrap past the foot. `removeBreakHyphen` takes it off. Sweeps of normal resumes found no such hyphens, so they don't change.

`CheckText` stays as the safety net, because Paged.js has other paths that drop or skip content without an error. It can't stop "Layout repeated", which Paged.js logs before any handler runs, so the offset fix has to prevent it.

Rejected: a schema `max` (saved resumes over it would fail validation and open empty, and it doesn't meet "any length"); `<wbr>` or zero-width spaces (don't fix the offset, and zero-width spaces would end up in copied text); splitting text into `<span>`s first (changes the markup and leaves the hyphen).

## Key files

- `components/builder/builder-paged-preview.tsx`: the `ResumeAtBreak` and `CheckText` handlers, and clearing the page count after a failed split. `builder-preview-toolbar.tsx` hides the counter with no count.
- `lib/correct-break-token.ts`, `lib/remove-break-hyphen.ts`, `lib/has-text-out-of-sight.ts`: the three helpers.

## Watch out for

- jsdom has no layout, so these fixes need a real browser for proof. jsdom's `Range` has no `getClientRects`, so tests that reach `hasTextOutOfSight` must stub it.
- Very large input isn't capped and a split has no time limit: 500,000 unbroken characters took about 45 s in headless Chromium, with the previous pages showing and edits waiting until it ended.
- A break inside a word with a soft hyphen falls one letter past the soft hyphen, and has no hyphen, like any other word broken across pages.
- `hasTextOutOfSight` tests only where a line starts on the right side, relying on the template's `wrap-anywhere`. Its 3 px foot tolerance is in zoomed pixels; revisit both if wrapping or zoom changes.
- Adjacent text nodes with no element before them can still get a wrong break from Paged.js, which `CheckText` then fails. No current template renders these.
- The one failed split found in Chrome, from repeated header separators, is now fixed, so the failure path is proven only by jsdom tests running real Paged.js with broken output.
