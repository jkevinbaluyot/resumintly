import type { SkillCategory } from "@/lib/resume-schema";

export type HarvardSkillsProps = {
  items: SkillCategory[];
};

/** One line per skill category: the label in bold, then its skills separated by commas. */
export function HarvardSkills({ items }: HarvardSkillsProps) {
  return items.map((category) => (
    <p key={category.id}>
      <strong className="font-bold">{`${category.label}:`}</strong> {category.items.join(", ")}
    </p>
  ));
}
