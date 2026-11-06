import { joinPresent } from "@/lib/join-present";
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
    <div key={reference.id} className="mt-[2.5mm] break-inside-avoid [[data-section-title]+&]:mt-0">
      <p className="font-bold">{reference.name}</p>
      <p className="italic">{joinPresent([reference.title, reference.company], ", ")}</p>
      <p>{joinPresent([reference.email, reference.phone])}</p>
    </div>
  ));
}
