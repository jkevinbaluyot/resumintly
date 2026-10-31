"use client";

import { Previewer } from "pagedjs";
import { useEffect, useRef, useState } from "react";
import { HarvardTemplate } from "@/components/harvard-template/harvard-template";
import type { Resume } from "@/lib/resume-schema";

export type BuilderPagedPreviewProps = {
  resume: Resume;
};

// Only the page rules, passed as text, so Paged.js neither fetches nor parses the app's
// Tailwind stylesheets; the pages still pick up their utility classes from the document.
// Each sheet the template draws (an <article>) is a whole page with its own margins, so
// Paged.js starts every sheet but the first on a new page.
const pageCss = "@page { size: A4; margin: 0; } article + article { break-before: page; }";

/**
 * The resume split into A4 pages by Paged.js. React renders the template into a source
 * node; once the fonts are ready a copy of it is paginated into a node React doesn't own.
 * Until the first pages are ready the source itself shows.
 */
export function BuilderPagedPreview({ resume }: BuilderPagedPreviewProps) {
  const sourceRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef<HTMLDivElement>(null);
  const [paginated, setPaginated] = useState(false);

  useEffect(() => {
    const template = sourceRef.current?.firstElementChild;
    const pages = pagesRef.current;
    if (!template || !pages) return;

    // A copy, because Paged.js marks up and splits the content it is given.
    const content = document.createElement("div");
    content.append(template.cloneNode(true));
    let active = true;
    let previewer: Previewer | undefined;

    const run = document.fonts.ready.then(async () => {
      if (!active) return;
      previewer = new Previewer();
      await previewer.preview(content, [{ [location.href]: pageCss }], pages);
      if (active) setPaginated(true);
    });

    return () => {
      active = false;
      // A run can't be stopped, so its pages are removed once it finishes.
      void run.finally(() => {
        if (!previewer) return;
        previewer.chunker.removePages();
        previewer.chunker.destroy();
        previewer.polisher.destroy();
      });
    };
  }, [resume]);

  return (
    <div>
      <div ref={sourceRef} hidden={paginated}>
        <HarvardTemplate resume={resume} />
      </div>
      {/* Paged.js adds its pages area as the only child; this spaces its pages apart on screen. */}
      <div ref={pagesRef} className="[&>div]:flex [&>div]:flex-col [&>div]:gap-[6mm] print:[&>div]:gap-0" />
    </div>
  );
}
