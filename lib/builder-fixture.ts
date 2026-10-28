/** The resume sections the builder rail lists, top to bottom, with Style pinned last. */
export const SECTION_IDS = [
  "header",
  "summary",
  "education",
  "experience",
  "skills",
  "references",
  "style",
] as const;

/** A builder section the rail can select. */
export type SectionId = (typeof SECTION_IDS)[number];

/** Whether edits are saved: "unavailable" when this browser's storage can't be written. */
export type SaveStatus = "saved" | "unavailable";

/** The data the builder frame shows. */
export type BuilderFrameData = {
  appName: string;
  saveStatus: SaveStatus;
  activeSection: SectionId;
};

/** The actions the builder frame reports. None carries a payload except the section picked. */
export type BuilderFrameEvents = {
  onDelete: () => void;
  onImportJson: () => void;
  onExportJson: () => void;
  onExportPdf: () => void;
  onStartBlank: () => void;
  onSelectSection: (section: SectionId) => void;
};

/** Dummy data for the builder frame until it is wired to the resume store. As in the design. */
export const builderFrameFixture: BuilderFrameData = {
  appName: "Resumaker",
  saveStatus: "saved",
  activeSection: "experience",
};

/** Storage can't be written, so the header says nothing is saved. */
export const builderFrameUnavailableFixture: BuilderFrameData = {
  ...builderFrameFixture,
  saveStatus: "unavailable",
};

/** The first section is selected, as when the builder opens. */
export const builderFrameHeaderSectionFixture: BuilderFrameData = {
  ...builderFrameFixture,
  activeSection: "header",
};
