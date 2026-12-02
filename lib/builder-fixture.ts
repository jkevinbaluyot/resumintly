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

/**
 * What the header says about saving: "pending" before the store hydrates, "saved" once the resume on screen is written,
 * "saving" while an edit waits for autosave, "unsaved" before the first edit, "recovered" after a saved resume that
 * couldn't be restored was copied (until a write works), and "unavailable" when this browser's storage can't be written.
 */
export type SaveStatus = "pending" | "saved" | "saving" | "unsaved" | "recovered" | "unavailable";

/** The data the builder frame shows. */
export type BuilderFrameData = {
  appName: string;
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
  appName: "Resumintly",
  activeSection: "experience",
};

/** The first section is selected, as when the builder opens. */
export const builderFrameHeaderSectionFixture: BuilderFrameData = {
  ...builderFrameFixture,
  activeSection: "header",
};

/**
 * The data the preview toolbar shows: the page in view, the page total and the zoom in percent.
 * With an undefined `pageCount`, the toolbar shows no page counter.
 */
export type PreviewToolbarData = {
  page: number;
  pageCount: number | undefined;
  zoom: number;
};

/** The zoom buttons the preview toolbar reports. Neither carries a payload. */
export type PreviewToolbarEvents = {
  onZoomIn: () => void;
  onZoomOut: () => void;
};

/** Dummy data for the preview toolbar until zoom is built; the builder counts the pages itself. As in the design. */
export const previewToolbarFixture: PreviewToolbarData = {
  page: 1,
  pageCount: 2,
  zoom: 76,
};

/** A resume that fits on one page. */
export const previewToolbarSinglePageFixture: PreviewToolbarData = {
  ...previewToolbarFixture,
  pageCount: 1,
};

/** The data the delete dialog shows: the resume's full name, which may be blank. */
export type DeleteDialogData = {
  fullName: string;
};

/** The buttons the delete dialog reports. None carries a payload. */
export type DeleteDialogEvents = {
  onCancel: () => void;
  onExportAndDelete: () => void;
  onDelete: () => void;
};

/** Dummy data for the delete dialog until it is wired to the resume store. As in the design. */
export const deleteDialogFixture: DeleteDialogData = {
  fullName: "Alex Rivera",
};

/** A resume with no name yet. */
export const deleteDialogEmptyNameFixture: DeleteDialogData = {
  fullName: "",
};

/** A name of spaces only reads as no name. */
export const deleteDialogWhitespaceNameFixture: DeleteDialogData = {
  fullName: "   ",
};

/** A name too long for one line, with one unbroken word wider than the dialog. */
export const deleteDialogLongNameFixture: DeleteDialogData = {
  fullName:
    "Alexandria Valentina Rivera-Montenegro de la Cruz y Santos Wolfeschlegelsteinhausenbergerdorffwelchevoralternwarengewissenhaftschaferswessenschafewarenwohlgepflegeund",
};
