"use client";

import type { ReactNode } from "react";
import { BuilderEducationEditor } from "@/components/builder/builder-education-editor";
import { BuilderExperienceEditor } from "@/components/builder/builder-experience-editor";
import { BuilderSkillsEditor } from "@/components/builder/builder-skills-editor";
import { SortableList } from "@/components/builder/builder-sortable-list";
import { BuilderSummaryEditor } from "@/components/builder/builder-summary-editor";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";
import type { SortableListProps } from "@/lib/editor-fixture";
import type { SectionKey } from "@/lib/resume-schema";

// The sortable list for the section cards, so a drag is announced as moving a section.
const SortableSectionList = (props: SortableListProps) => <SortableList {...props} itemName="section" />;

/**
 * The Summary, Education, Experience and Skills editor cards, drawn in the store's
 * `settings.sectionOrder` and dropped where they are let go when dragged, as dnd-kit reads out.
 * Until the saved resume is read back it renders nothing: the Header card above shows the Editor
 * pane's one loading status. The cards' drag handles and up and down buttons are not wired yet.
 */
export function BuilderSectionList() {
  const sectionOrder = useResumeStore((state) => state.resume.settings.sectionOrder);
  const replacements = useResumeStore((state) => state.replacements);
  const moveSection = useResumeStore((state) => state.moveSection);
  const hydrated = useResumeStoreHydrated();

  if (!hydrated) {
    return null;
  }
  // Remounted when the whole resume is replaced, so no entry from the old one stays open.
  // Skills has no key: it keeps no UI state that a new resume should reset.
  const editors: { [Key in SectionKey]: ReactNode } = {
    summary: <BuilderSummaryEditor />,
    education: <BuilderEducationEditor key={`education-${replacements}`} />,
    experience: <BuilderExperienceEditor key={`experience-${replacements}`} />,
    skills: <BuilderSkillsEditor />,
  };
  return (
    <SortableSectionList
      ids={sectionOrder}
      listClassName="flex flex-col gap-6"
      onMove={moveSection}
      renderItem={(id, _index, { setNode, style }) => (
        <li ref={setNode} style={style}>
          {editors[id as SectionKey]}
        </li>
      )}
    />
  );
}
