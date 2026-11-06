import type { ReactNode } from "react";

export type HarvardLinkProps = {
  href: string;
  children: ReactNode;
  /** Shows the link as underlined text with no link, for a resume that is only a picture. */
  decorative?: boolean;
};

/** A link in the resume: underlined, and opens in a new tab. */
export function HarvardLink({ href, children, decorative = false }: HarvardLinkProps) {
  if (decorative) return <span className="underline">{children}</span>;

  return (
    <a className="underline" href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}
