import type { ReactNode } from "react";

export type HarvardSectionProps = {
  title: string;
  children: ReactNode;
};

/** A resume section: an uppercase heading in the accent over an accent rule, then its content. */
export function HarvardSection({ title, children }: HarvardSectionProps) {
  return (
    <section className="mt-[4.5mm] break-inside-avoid first:mt-0">
      <h2 className="mb-[2mm] border-b border-resume-accent pb-[0.6mm] font-display text-[10.5pt] leading-tight tracking-[0.06em] text-resume-accent uppercase break-after-avoid">
        {title}
      </h2>
      {children}
    </section>
  );
}
