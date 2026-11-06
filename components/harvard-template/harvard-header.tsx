import { Fragment } from "react";
import { HarvardLink } from "@/components/harvard-template/harvard-link";
import { renderableLinks } from "@/lib/header-links";
import { joinPresent } from "@/lib/join-present";
import type { Header } from "@/lib/resume-schema";

export type HarvardHeaderProps = {
  header: Header;
  /** Renders the name as a plain block and the links as text, so the header adds no heading or link to the page. */
  decorative?: boolean;
};

/** The resume header: name, contact line and links line, centred. Blank fields and links are left out. Links show their label or url without scheme, link to the full url and open in a new tab. */
export function HarvardHeader({ header, decorative = false }: HarvardHeaderProps) {
  const contact = joinPresent([header.email, header.phone, header.location]);
  const links = renderableLinks(header.links);
  const Name = decorative ? "div" : "h1";

  return (
    <header className="mb-[5mm] text-center text-[9.5pt]">
      <Name className="mb-[3mm] font-display text-[25pt] leading-none text-resume-accent">
        {header.fullName}
      </Name>
      <p>{contact}</p>
      {links.length > 0 && (
        <p>
          {links.map((link, index) => (
            <Fragment key={link.id}>
              {index > 0 && " · "}
              <HarvardLink href={link.href} decorative={decorative}>{link.text}</HarvardLink>
            </Fragment>
          ))}
        </p>
      )}
    </header>
  );
}
