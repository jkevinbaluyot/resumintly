---
ticket: 9gjbrdt3mwyedam3
branch: 9gjbrdt3mwyedam3-announce-repeated-link-moves-made-up-down-buttons
base: main
---

# Announce repeated link moves made with the up and down buttons

## What changed

The status text left by an up or down button move is cleared as soon as the list changes order some other way: a row added, removed or dragged, an undo, or for bullets a different entry opened. The next identical button move then goes from an empty region to its sentence, so a screen reader reads it again. Repeating the same move twice in a row was already announced on `main` through a trailing no-break space, and that is unchanged.

## Why it's built this way

- Fixed once in the shared hook `useBuilderMoveButtons`, so every list with move buttons gets it, not only the header links.
- The hook keeps `{ text, order }`: `order` is the ids, joined, as its own last move left them. During render, when the current `ids` order differs and the text isn't empty, it resets the text to `""`. This is React's "adjust state when a prop changes" pattern, with no effect.
- The live region itself is never re-mounted, because some screen readers skip a region that is re-mounted. Only its text changes.

## Key files

- `components/builder/use-builder-move-buttons.tsx`: the move, the announcement text and when it is cleared.
- `components/builder/builder-frame.test.ts`: the "clears the status of an earlier button move" tests for removal and drag.

## Watch out for

- The ` ` in the hook must stay an escape. A literal no-break space looks like an ordinary space, and an editor or formatter could turn it into one, which would break the repeat-move announcement.
- Two clicks within one render both see the same `ids`. The second move's text is then cleared on the next render. This was already an edge case before this branch.
- Tests that drag or change stored data in `builder-frame.test.ts` wait `AUTOSAVE_DELAY_MS` before unmounting. Without that wait, a later bullet drop-line test failed. The cause wasn't found.
- No one has checked with a real screen reader (VoiceOver or NVDA) that both presses are read.
