import { Fragment } from "react";
import type { Header } from "@/lib/resume-schema";

export type HarvardHeaderProps = {
  header: Header;
};

/** The resume header: name, contact line and links line, centred. Links show as stored. */
export function HarvardHeader({ header }: HarvardHeaderProps) {
  const contact = [header.email, header.phone, header.location].filter(Boolean).join(" · ");

  return (
    <header className="mb-[5mm] text-center">
      <h1 className="mb-[2.5mm] font-display text-[27pt] leading-none text-resume-accent">
        {header.fullName}
      </h1>
      <p>{contact}</p>
      {header.links.length > 0 && (
        <p>
          {header.links.map((link, index) => (
            <Fragment key={link.id}>
              {index > 0 && " · "}
              <span className="underline">{link.url}</span>
            </Fragment>
          ))}
        </p>
      )}
    </header>
  );
}
