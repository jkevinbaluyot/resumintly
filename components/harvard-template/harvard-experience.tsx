import { HarvardEntry } from "@/components/harvard-template/harvard-entry";
import { HarvardInlineMarkdown } from "@/components/harvard-template/harvard-inline-markdown";
import type { ExperienceItem } from "@/lib/resume-schema";

export type HarvardExperienceProps = {
  items: ExperienceItem[];
};

/** The experience entries: company and location, title and dates, then the bullets with their limited Markdown. */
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
          {item.bullets.map((bullet) => (
            <li key={bullet.id} className="pl-[0.5mm]">
              <HarvardInlineMarkdown text={bullet.text} />
            </li>
          ))}
        </ul>
      )}
    </HarvardEntry>
  ));
}
