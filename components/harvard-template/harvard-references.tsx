import type { Resume } from "@/lib/resume-schema";

export type HarvardReferencesProps = {
  references: Resume["references"];
};

/** The references: name in bold, "title, company" in italic, then "email · phone". */
export function HarvardReferences({ references }: HarvardReferencesProps) {
  return references.items.map((reference) => (
    <div key={reference.id} className="mt-[2.5mm] break-inside-avoid first:mt-0">
      <p className="font-bold">{reference.name}</p>
      <p className="italic">{[reference.title, reference.company].filter(Boolean).join(", ")}</p>
      <p>{[reference.email, reference.phone].filter(Boolean).join(" · ")}</p>
    </div>
  ));
}
