import type { CSSProperties, ReactNode } from "react";
import { HarvardEducation } from "@/components/harvard-template/harvard-education";
import { HarvardExperience } from "@/components/harvard-template/harvard-experience";
import { HarvardHeader } from "@/components/harvard-template/harvard-header";
import { HarvardInlineMarkdown } from "@/components/harvard-template/harvard-inline-markdown";
import { HarvardReferences } from "@/components/harvard-template/harvard-references";
import { HarvardSection } from "@/components/harvard-template/harvard-section";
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
      <p>
        <HarvardInlineMarkdown text={resume.summary.text} />
      </p>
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
 * The Harvard resume template for `resume`, as one continuous flow: the header, the body
 * sections in their order, then References. The preview splits it into A4 pages. Read-only:
 * it takes everything from the resume and reports no events. The accent is passed down as
 * the `--resume-accent` CSS variable, because `--accent` is the app's own colour. A string
 * too long for a line (a long URL) wraps anywhere, as the page clips what runs past it.
 */
export function HarvardTemplate({ resume }: HarvardTemplateProps) {
  const style = { "--resume-accent": resume.settings.accentColor } as CSSProperties;

  return (
    <div style={style} className="font-sans text-[10pt] leading-[1.5] text-ink wrap-anywhere [print-color-adjust:exact]">
      <HarvardHeader header={resume.header} />
      {bodySections(resume).map((key) => bodySection[key](resume))}
      {showReferences(resume) && (
        <HarvardSection title="References">
          <HarvardReferences
            references={{ ...resume.references, items: visibleReferences(resume.references.items) }}
          />
        </HarvardSection>
      )}
    </div>
  );
}
