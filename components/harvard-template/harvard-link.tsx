import type { ReactNode } from "react";

export type HarvardLinkProps = {
  href: string;
  children: ReactNode;
};

/** A link in the resume: underlined, and opens in a new tab. */
export function HarvardLink({ href, children }: HarvardLinkProps) {
  return (
    <a className="underline" href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}
