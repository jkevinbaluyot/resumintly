import type { ReactNode } from "react";

export type HarvardEntryProps = {
  heading: string;
  location: string;
  subheading: string;
  dates: string;
  children?: ReactNode;
};

/**
 * One education or experience entry: the bold heading with the location on the right,
 * then the italic subheading with the dates on the right, then any details. The right-hand
 * fields stay whole, up to half the line, so a very long one can't crowd out its neighbour.
 */
export function HarvardEntry({ heading, location, subheading, dates, children }: HarvardEntryProps) {
  return (
    <div className="mt-[2.5mm] break-inside-avoid [section>:first-child+&]:mt-0">
      <div className="flex items-baseline justify-between gap-[4mm]">
        <p className="font-bold">{heading}</p>
        <p className="max-w-1/2 shrink-0 text-right">{location}</p>
      </div>
      <div className="flex items-baseline justify-between gap-[4mm]">
        <p className="italic">{subheading}</p>
        <p className="max-w-1/2 shrink-0 text-right italic">{dates}</p>
      </div>
      {children}
    </div>
  );
}
