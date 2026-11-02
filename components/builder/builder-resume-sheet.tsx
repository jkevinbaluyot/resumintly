import type { ReactNode } from "react";

export type BuilderResumeSheetProps = {
  className?: string;
  children: ReactNode;
};

/** The unsplit resume on an A4 sheet with the pages' margins. */
export function BuilderResumeSheet({ className = "", children }: BuilderResumeSheetProps) {
  return <div className={`min-h-[297mm] w-[210mm] bg-paper px-[19mm] pt-[17mm] pb-[16mm] ${className}`}>{children}</div>;
}
