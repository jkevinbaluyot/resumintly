import type { Resume } from "@/lib/resume-schema";

export type HarvardReferencesProps = {
  references: Resume["references"];
};

/**
 * The references: name in bold, "title, company" in italic, then "email · phone". In
 * "onRequest" mode only the "References available upon request." line shows.
 */
export function HarvardReferences({ references }: HarvardReferencesProps) {
  if (references.mode === "onRequest") {
    return <p>References available upon request.</p>;
  }

  return references.items.map((reference) => (
    <div key={reference.id} className="mt-[2.5mm] break-inside-avoid [h2+&]:mt-0">
      <p className="font-bold">{reference.name}</p>
      <p className="italic">{[reference.title, reference.company].filter(Boolean).join(", ")}</p>
      <p>{[reference.email, reference.phone].filter(Boolean).join(" · ")}</p>
    </div>
  ));
}
