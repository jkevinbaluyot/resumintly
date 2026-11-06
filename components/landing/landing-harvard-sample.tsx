import { HarvardTemplate } from "@/components/harvard-template/harvard-template";
import { exampleResume } from "@/lib/example-resume";

/**
 * The example resume in the Harvard template, as a picture: the first A4 page, scaled down
 * to fit the section at any width, without the paginator. It adds no headings or links to
 * the landing page, is hidden from screen readers and keyboard focus, and is left out of print.
 * The sheet's size and margins match the builder's sheet (builder-resume-sheet.tsx), so the
 * sample lays out like the preview.
 */
export function LandingHarvardSample() {
  return (
    <div
      aria-hidden="true"
      inert
      className="h-[297mm] w-[210mm] shrink-0 self-center overflow-hidden rounded-sm bg-paper px-[19mm] pt-[17mm] pb-[16mm] shadow-lg [zoom:0.29] sm:[zoom:0.6] print:hidden"
    >
      <HarvardTemplate resume={exampleResume} decorative />
    </div>
  );
}
