---
ticket: zcwid0h6mvn60dgm
branch: zcwid0h6mvn60dgm-export-pdf-through-browser-print
base: main
---

# Export the PDF through browser print

## What changed

The builder's Export PDF button now calls `window.print()`. While printing, from the button or Ctrl+P, `document.title` becomes `<Full-Name>-Resume` so Save as PDF can suggest it as the file name, and the previous title comes back afterwards. A blank name gives `Resume`.

## Why it's built this way

- The print CSS was already in place from the builder frame and pagination tickets. Chromium PDFs matched the preview, so this branch adds no CSS.
- The title follows `beforeprint`/`afterprint` rather than the click handler, so Ctrl+P gets it too.
- `useBuilderPrintTitle` reads the name from the store when printing starts instead of subscribing to it, so name edits don't re-render the frame.
- While the paginator loads, the preview shows the unsplit resume, not a blank sheet, so Export PDF and Ctrl+P both print the resume. The button stays enabled, as the ticket keeps its markup unchanged.
- `pdfTitle` treats control characters, filename-unsafe characters, dashes of any kind and the minus sign as separators, so a title never has doubled, leading or trailing hyphens. It removes invisible format characters (`\p{Cf}`) rather than separating on them, as they sit inside words, and removes dots starting a word, so the file isn't hidden on macOS or Linux. Unicode letters are kept.
- The title is only restored if it is still the print title, so one set since printing began, such as by the next route, stays.

## Key files

- `lib/pdf-title.ts`: builds the title from the full name.
- `components/builder/use-builder-print-title.tsx`: swaps and restores the title around printing.
- `components/builder/builder-unsplit-resume.tsx`: the resume on one sheet, while the paginator loads or if it can't.
- `components/builder/builder-frame.tsx`: `handleExportPdf`.

## Watch out for

- Checked only with `page.pdf()` in headless Chromium. Not checked: the real dialog, the Save as PDF file name, Edge and Firefox. `body` stays `flex flex-col` in print, so look there first if Firefox paginates differently.
- If a browser reads the file name before `beforeprint`, the title must also be set before calling `window.print()`.
- In extracted PDF text, each page's "n / N" footer comes before the page's content, and pdf.js shows gaps in tracked headings (`S UMMARY`). Neither is fixed.
- Printing while a re-split is pending prints the unsplit source sheet, so the browser chooses the breaks. They matched the settled preview in the one case tested, but nothing guarantees it.
- The blank placeholder still shows until the saved resume is read back, just after mount, and would print if something printed before then.
