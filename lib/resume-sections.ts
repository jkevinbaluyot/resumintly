import type { Resume, SectionKey } from "./resume-schema.ts";

// Whether any of `values` has non-whitespace text.
const anyText = (values: readonly string[]) => values.some((value) => value.trim() !== "");

// Whether section `key` of `resume` has something to show. Whitespace-only text counts as blank.
const hasContent: { [Key in SectionKey]: (resume: Resume) => boolean } = {
  summary: (resume) => anyText([resume.summary.text]),
  education: (resume) =>
    resume.education.items.some((item) => anyText([item.school, item.location, item.degree, item.dates])),
  experience: (resume) =>
    resume.experience.items.some((item) =>
      anyText([item.company, item.title, item.location, item.dates, ...item.bullets]),
    ),
  skills: (resume) => resume.skills.items.some((item) => anyText([item.label, ...item.items])),
};

// The body sections to show, in `settings.sectionOrder`: those that are visible and not empty.
export function bodySections(resume: Resume): SectionKey[] {
  return resume.settings.sectionOrder.filter((key) => resume[key].visible && hasContent[key](resume));
}

// Whether to show References: when visible and either on request (the line needs no entries)
// or listing at least one entry with a non-blank field.
export function showReferences(resume: Resume): boolean {
  const { visible, mode, items } = resume.references;
  if (!visible) return false;
  if (mode === "onRequest") return true;
  return items.some((item) => anyText([item.name, item.title, item.company, item.email, item.phone]));
}
