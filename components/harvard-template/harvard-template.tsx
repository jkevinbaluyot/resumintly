import type { CSSProperties } from "react";
import { HarvardEducation } from "@/components/harvard-template/harvard-education";
import { HarvardExperience } from "@/components/harvard-template/harvard-experience";
import { HarvardHeader } from "@/components/harvard-template/harvard-header";
import { HarvardReferences } from "@/components/harvard-template/harvard-references";
import { HarvardSection } from "@/components/harvard-template/harvard-section";
import { HarvardSheet } from "@/components/harvard-template/harvard-sheet";
import { HarvardSkills } from "@/components/harvard-template/harvard-skills";
import type { Resume } from "@/lib/resume-schema";

export type HarvardTemplateProps = {
  resume: Resume;
};

// Static split until real pagination: Summary to Skills on the first sheet, References on the second.
const PAGE_COUNT = 2;

/**
 * The Harvard resume template for `resume`. Read-only: it takes everything from the
 * resume and reports no events. The accent is passed down as the `--resume-accent`
 * CSS variable, because `--accent` is the app's own colour.
 */
export function HarvardTemplate({ resume }: HarvardTemplateProps) {
  const style = { "--resume-accent": resume.settings.accentColor } as CSSProperties;

  return (
    <div style={style} className="flex flex-col gap-[6mm] font-sans [print-color-adjust:exact] print:gap-0">
      <HarvardSheet page={1} pageCount={PAGE_COUNT}>
        <HarvardHeader header={resume.header} />
        <HarvardSection title="Summary">
          <p>{resume.summary.text}</p>
        </HarvardSection>
        <HarvardSection title="Education">
          <HarvardEducation items={resume.education.items} />
        </HarvardSection>
        <HarvardSection title="Experience">
          <HarvardExperience items={resume.experience.items} />
        </HarvardSection>
        <HarvardSection title="Skills">
          <HarvardSkills items={resume.skills.items} />
        </HarvardSection>
      </HarvardSheet>
      <HarvardSheet page={2} pageCount={PAGE_COUNT}>
        <HarvardSection title="References">
          <HarvardReferences references={resume.references} />
        </HarvardSection>
      </HarvardSheet>
    </div>
  );
}
