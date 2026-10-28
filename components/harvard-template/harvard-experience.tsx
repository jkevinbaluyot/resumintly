import { HarvardEntry } from "@/components/harvard-template/harvard-entry";
import type { ExperienceItem } from "@/lib/resume-schema";

export type HarvardExperienceProps = {
  items: ExperienceItem[];
};

/** The experience entries: company and location, title and dates, then the bullets as typed. */
export function HarvardExperience({ items }: HarvardExperienceProps) {
  return items.map((item) => (
    <HarvardEntry
      key={item.id}
      heading={item.company}
      location={item.location}
      subheading={item.title}
      dates={item.dates}
    >
      {item.bullets.length > 0 && (
        <ul className="mt-[1mm] list-disc pl-[4.5mm]">
          {item.bullets.map((bullet, index) => (
            // Bullets are plain strings with no id; their order is their identity.
            <li key={index} className="pl-[0.5mm]">
              {bullet}
            </li>
          ))}
        </ul>
      )}
    </HarvardEntry>
  ));
}
