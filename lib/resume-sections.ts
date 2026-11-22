import type { EducationItem, ExperienceItem, ReferenceItem, Resume, SectionKey, SkillCategory } from "./resume-schema.ts";

// Whether `value` has non-whitespace text.
export const isText = (value: string) => value.trim() !== "";

// The text of a field's part: a string, or the `text` of a list item such as a bullet.
const partText = (part: unknown) =>
  typeof part === "string" ? part : typeof part === "object" && part !== null && "text" in part ? part.text : undefined;

// Whether any field of `item` but its `id` has text, including the texts in a list field,
// so a field added to the schema counts without being listed here.
const hasText = (item: { id: string }) =>
  Object.entries(item).some(([key, value]) => {
    if (key === "id") return false;
    return [value].flat().some((part) => {
      const text = partText(part);
      return typeof text === "string" && isText(text);
    });
  });

// The education entries to show: those with a non-blank field.
export function visibleEducation(items: readonly EducationItem[]): EducationItem[] {
  return items.filter(hasText);
}

// The experience entries to show, without their blank bullets: those with a non-blank field or bullet.
export function visibleExperience(items: readonly ExperienceItem[]): ExperienceItem[] {
  return items.map((item) => ({ ...item, bullets: item.bullets.filter((bullet) => isText(bullet.text)) })).filter(hasText);
}

// The skill groups to show, without their blank skills: those with at least one skill,
// as a label alone has nothing to list.
export function visibleSkills(items: readonly SkillCategory[]): SkillCategory[] {
  return items.map((item) => ({ ...item, items: item.items.filter((skill) => isText(skill.text)) })).filter((item) => item.items.length > 0);
}

// The references to show in full mode: those with a non-blank field.
export function visibleReferences(items: readonly ReferenceItem[]): ReferenceItem[] {
  return items.filter(hasText);
}

// Whether section `key` of `resume` has something to show. Whitespace-only text counts as blank.
const hasContent: { [Key in SectionKey]: (resume: Resume) => boolean } = {
  summary: (resume) => isText(resume.summary.text),
  education: (resume) => visibleEducation(resume.education.items).length > 0,
  experience: (resume) => visibleExperience(resume.experience.items).length > 0,
  skills: (resume) => visibleSkills(resume.skills.items).length > 0,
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
  return visibleReferences(items).length > 0;
}
