import { Fragment } from "react";
import { joinPresent, linkHref, linkText } from "@/lib/header-links";
import type { Header } from "@/lib/resume-schema";

export type HarvardHeaderProps = {
  header: Header;
};

/** The resume header: name, contact line and links line, centred. Blank fields and links are left out. Links show their label or url without scheme and link to the full url. */
export function HarvardHeader({ header }: HarvardHeaderProps) {
  const contact = joinPresent([header.email, header.phone, header.location]);
  const links = header.links.filter((link) => link.url.trim() !== "");

  return (
    <header className="mb-[5mm] text-center text-[9.5pt]">
      <h1 className="mb-[3mm] font-display text-[25pt] leading-none text-resume-accent">
        {header.fullName}
      </h1>
      <p>{contact}</p>
      {links.length > 0 && (
        <p>
          {links.map((link, index) => (
            <Fragment key={link.id}>
              {index > 0 && " · "}
              <a className="underline" href={linkHref(link.url)}>
                {linkText(link)}
              </a>
            </Fragment>
          ))}
        </p>
      )}
    </header>
  );
}
