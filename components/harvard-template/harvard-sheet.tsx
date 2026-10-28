import type { ReactNode } from "react";

export type HarvardSheetProps = {
  page: number;
  pageCount: number;
  children: ReactNode;
};

/** One A4 sheet of the resume: white paper, black body text, mm margins and a page footer. */
export function HarvardSheet({ page, pageCount, children }: HarvardSheetProps) {
  return (
    <article
      aria-label={`Page ${page} of ${pageCount}`}
      className="relative h-[297mm] w-[210mm] shrink-0 overflow-hidden bg-paper px-[19mm] pt-[17mm] pb-[16mm] text-[10pt] leading-[1.5] text-ink [page:resume] break-after-page last:break-after-auto"
    >
      {children}
      <footer className="absolute inset-x-0 bottom-[8mm] text-center text-[6.5pt] text-ink-muted">
        {page} / {pageCount}
      </footer>
    </article>
  );
}
