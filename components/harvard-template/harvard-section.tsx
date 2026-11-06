import type { ReactNode } from "react";

export type HarvardSectionProps = {
  title: string;
  children: ReactNode;
  /** Renders the title as a plain block, so the section adds no heading to the page. */
  decorative?: boolean;
};

/** A resume section: an uppercase heading in the accent over an accent rule, then its content. */
export function HarvardSection({ title, children, decorative = false }: HarvardSectionProps) {
  const Title = decorative ? "div" : "h2";

  return (
    <section className="mt-[4.5mm] break-inside-avoid first:mt-0">
      <Title data-section-title className="mb-[2mm] border-b border-resume-accent pb-[0.6mm] font-display text-[10.5pt] leading-tight tracking-[0.06em] text-resume-accent uppercase break-after-avoid">
        {title}
      </Title>
      {children}
    </section>
  );
}
