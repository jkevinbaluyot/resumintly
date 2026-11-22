import type { SkillCategory } from "@/lib/resume-schema";
import { isText } from "@/lib/resume-sections";

export type HarvardSkillsProps = {
  items: SkillCategory[];
};

/** One line per skill category: the label in bold, then its skills separated by commas. A blank label is left out, with its colon. */
export function HarvardSkills({ items }: HarvardSkillsProps) {
  return items.map((category) => (
    <p key={category.id}>
      {isText(category.label) && (
        <>
          <strong className="font-bold">{`${category.label}:`}</strong>{" "}
        </>
      )}
      {category.items.map((skill) => skill.text).join(", ")}
    </p>
  ));
}
