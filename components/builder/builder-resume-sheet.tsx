"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { releaseTallBlocks, restoreTallBlocks } from "@/lib/release-tall-blocks";

export type BuilderResumeSheetProps = {
  className?: string;
  children: ReactNode;
};

/**
 * The unsplit resume on an A4 sheet with the pages' margins. In print its margins and footer
 * come from `@page resume-sheet`, so each printed page repeats them as the split pages do, and
 * blocks too tall for a page may break, as they do when split.
 */
export function BuilderResumeSheet({ className = "", children }: BuilderResumeSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let released: Element[] = [];
    const release = () => {
      // Its content, as the sheet itself may be display: none on screen, leaving nothing to measure.
      const content = sheetRef.current?.firstElementChild;
      if (content) released = releaseTallBlocks(content, document.body);
    };
    const restore = () => {
      restoreTallBlocks(released);
      released = [];
    };
    window.addEventListener("beforeprint", release);
    window.addEventListener("afterprint", restore);
    return () => {
      window.removeEventListener("beforeprint", release);
      window.removeEventListener("afterprint", restore);
    };
  }, []);

  return (
    <div
      ref={sheetRef}
      className={`min-h-[297mm] w-[210mm] bg-paper px-[19mm] pt-[17mm] pb-[16mm] print:min-h-0 print:w-auto print:p-0 print:[page:resume-sheet] ${className}`}
    >
      {children}
    </div>
  );
}
