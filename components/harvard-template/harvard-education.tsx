import { HarvardEntry } from "@/components/harvard-template/harvard-entry";
import type { EducationItem } from "@/lib/resume-schema";

export type HarvardEducationProps = {
  items: EducationItem[];
};

/** The education entries: school and location, then degree and dates. */
export function HarvardEducation({ items }: HarvardEducationProps) {
  return items.map((item) => (
    <HarvardEntry
      key={item.id}
      heading={item.school}
      location={item.location}
      subheading={item.degree}
      dates={item.dates}
    />
  ));
}
