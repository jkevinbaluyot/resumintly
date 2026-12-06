"use client";

import type { ReactNode } from "react";
import { BuilderEducationEditor } from "@/components/builder/builder-education-editor";
import { BuilderExperienceEditor } from "@/components/builder/builder-experience-editor";
import { BuilderSkillsEditor } from "@/components/builder/builder-skills-editor";
import { SortableList } from "@/components/builder/builder-sortable-list";
import { BuilderSummaryEditor } from "@/components/builder/builder-summary-editor";
import { useBuilderMoveButtons } from "@/components/builder/use-builder-move-buttons";
import { SectionTitleRowSortable } from "@/components/editor/editor-section-card";
import { useResumeStore, useResumeStoreHydrated } from "@/components/resume-store-provider";
import type { MoveDirection, SortableListProps } from "@/lib/editor-fixture";
import type { SectionKey } from "@/lib/resume-schema";

// The sortable list for the section cards, so a drag is announced as moving a section.
const SortableSectionList = (props: SortableListProps) => <SortableList {...props} itemName="section" />;

/**
 * The Summary, Education, Experience and Skills editor cards, drawn in the store's
 * `settings.sectionOrder` and dropped where they are let go when dragged by their title row's grip,
 * as dnd-kit reads out. Their up and down buttons move them one place, read out by a live region;
 * up is disabled on the first and down on the last. Until the saved resume is read back it renders
 * nothing: the Header card above shows the Editor pane's one loading status.
 */
export function BuilderSectionList() {
  const sectionOrder = useResumeStore((state) => state.resume.settings.sectionOrder);
  const replacements = useResumeStore((state) => state.replacements);
  const moveSection = useResumeStore((state) => state.moveSection);
  const hydrated = useResumeStoreHydrated();
  const { moveStatus, onMove } = useBuilderMoveButtons("section", sectionOrder, moveSection);

  if (!hydrated) {
    return null;
  }
  // Remounted when the whole resume is replaced, so no entry from the old one stays open.
  // Skills has no key: it keeps no UI state that a new resume should reset.
  const move = (key: SectionKey) => (direction: MoveDirection) => onMove(key, direction);
  const editors: { [Key in SectionKey]: ReactNode } = {
    summary: <BuilderSummaryEditor onMoveSection={move("summary")} />,
    education: <BuilderEducationEditor key={`education-${replacements}`} onMoveSection={move("education")} />,
    experience: <BuilderExperienceEditor key={`experience-${replacements}`} onMoveSection={move("experience")} />,
    skills: <BuilderSkillsEditor onMoveSection={move("skills")} />,
  };
  return (
    <>
      <SortableSectionList
        ids={sectionOrder}
        listClassName="flex flex-col gap-6"
        onMove={moveSection}
        renderItem={(id, index, { setNode, style, handleProps, setHandleNode }) => (
          <li ref={setNode} style={style} data-section={id}>
            {/* Only the title row's grip: the lists inside the card keep their own handles. */}
            <SectionTitleRowSortable
              value={{ handleProps, setHandleNode, moveUpDisabled: index === 0, moveDownDisabled: index === sectionOrder.length - 1 }}
            >
              {editors[id as SectionKey]}
            </SectionTitleRowSortable>
          </li>
        )}
      />
      <p role="status" className="sr-only">
        {moveStatus}
      </p>
    </>
  );
}
