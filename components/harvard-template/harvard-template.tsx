import type { CSSProperties } from "react";
import { HarvardHeader } from "@/components/harvard-template/harvard-header";
import { HarvardSheet } from "@/components/harvard-template/harvard-sheet";
import type { Resume } from "@/lib/resume-schema";

export type HarvardTemplateProps = {
  resume: Resume;
};

/**
 * The Harvard resume template for `resume`. Read-only: it takes everything from the
 * resume and reports no events. The accent is passed down as the `--resume-accent`
 * CSS variable, because `--accent` is the app's own colour.
 */
export function HarvardTemplate({ resume }: HarvardTemplateProps) {
  const style = { "--resume-accent": resume.settings.accentColor } as CSSProperties;

  return (
    <div style={style} className="flex flex-col gap-[6mm] font-sans [print-color-adjust:exact] print:gap-0">
      <HarvardSheet page={1} pageCount={2}>
        <HarvardHeader header={resume.header} />
      </HarvardSheet>
    </div>
  );
}
