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
- `BuilderPrintTitle` is a separate leaf that renders nothing, so name edits don't re-render the frame and no node can start a blank printed page.
- `pdfTitle` treats filename-unsafe characters and typed hyphens as separators, so a title never has doubled, leading or trailing hyphens. Unicode letters are kept.

## Key files

- `lib/pdf-title.ts`: builds the title from the full name.
- `components/builder/builder-print-title.tsx`: swaps and restores the title around printing.
- `components/builder/builder-frame.tsx`: `handleExportPdf`.

## Watch out for

- Checked only with `page.pdf()` in headless Chromium. Not checked: the real dialog, the Save as PDF file name, Edge and Firefox. `body` stays `flex flex-col` in print, so look there first if Firefox paginates differently.
- If a browser reads the file name before `beforeprint`, the title must also be set before calling `window.print()`.
- In extracted PDF text, each page's "n / N" footer comes before the page's content, and pdf.js shows gaps in tracked headings (`S UMMARY`). Neither is fixed.
- Printing while a re-split is pending prints the unsplit source sheet, so the browser chooses the breaks. They matched the settled preview in the one case tested, but nothing guarantees it.
- Export PDF works while the Paged.js chunk is still loading, when the blank placeholder would print (from reading the code, not run).
