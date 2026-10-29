import type { CSSProperties, ReactNode } from "react";
import { HarvardEducation } from "@/components/harvard-template/harvard-education";
import { HarvardExperience } from "@/components/harvard-template/harvard-experience";
import { HarvardHeader } from "@/components/harvard-template/harvard-header";
import { HarvardReferences } from "@/components/harvard-template/harvard-references";
import { HarvardSection } from "@/components/harvard-template/harvard-section";
import { HarvardSheet } from "@/components/harvard-template/harvard-sheet";
import { HarvardSkills } from "@/components/harvard-template/harvard-skills";
import type { Resume, SectionKey } from "@/lib/resume-schema";
import {
  bodySections,
  showReferences,
  visibleEducation,
  visibleExperience,
  visibleReferences,
  visibleSkills,
} from "@/lib/resume-sections";

export type HarvardTemplateProps = {
  resume: Resume;
};

// The section each body key renders, with only its entries that have something to show.
const bodySection: { [Key in SectionKey]: (resume: Resume) => ReactNode } = {
  summary: (resume) => (
    <HarvardSection key="summary" title="Summary">
      <p>{resume.summary.text}</p>
    </HarvardSection>
  ),
  education: (resume) => (
    <HarvardSection key="education" title="Education">
      <HarvardEducation items={visibleEducation(resume.education.items)} />
    </HarvardSection>
  ),
  experience: (resume) => (
    <HarvardSection key="experience" title="Experience">
      <HarvardExperience items={visibleExperience(resume.experience.items)} />
    </HarvardSection>
  ),
  skills: (resume) => (
    <HarvardSection key="skills" title="Skills">
      <HarvardSkills items={visibleSkills(resume.skills.items)} />
    </HarvardSection>
  ),
};

/**
 * The Harvard resume template for `resume`. Read-only: it takes everything from the
 * resume and reports no events. The accent is passed down as the `--resume-accent`
 * CSS variable, because `--accent` is the app's own colour.
 */
export function HarvardTemplate({ resume }: HarvardTemplateProps) {
  const style = { "--resume-accent": resume.settings.accentColor } as CSSProperties;
  // Static split until real pagination: the body sections on the first sheet, References on the second.
  const references = showReferences(resume);
  const pageCount = references ? 2 : 1;

  return (
    <div style={style} className="flex flex-col gap-[6mm] font-sans [print-color-adjust:exact] print:gap-0">
      <HarvardSheet page={1} pageCount={pageCount}>
        <HarvardHeader header={resume.header} />
        {bodySections(resume).map((key) => bodySection[key](resume))}
      </HarvardSheet>
      {references && (
        <HarvardSheet page={2} pageCount={pageCount}>
          <HarvardSection title="References">
            <HarvardReferences
              references={{ ...resume.references, items: visibleReferences(resume.references.items) }}
            />
          </HarvardSection>
        </HarvardSheet>
      )}
    </div>
  );
}
