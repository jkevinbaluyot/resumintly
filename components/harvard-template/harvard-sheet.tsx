import type { ReactNode } from "react";

export type HarvardSheetProps = {
  page: number;
  pageCount: number;
  children: ReactNode;
};

/** One A4 sheet of the resume: white paper, black body text, page margins in mm. */
export function HarvardSheet({ page, pageCount, children }: HarvardSheetProps) {
  return (
    <article
      aria-label={`Page ${page} of ${pageCount}`}
      className="relative h-[297mm] w-[210mm] shrink-0 overflow-hidden bg-paper px-[19mm] pt-[17mm] pb-[16mm] text-[9.5pt] leading-[1.45] text-ink break-after-page last:break-after-auto"
    >
      {children}
    </article>
  );
}
