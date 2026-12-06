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
};

/** The actions the builder frame's header reports. None carries a payload. */
export type BuilderFrameEvents = {
  onDelete: () => void;
  onImportJson: () => void;
  onExportJson: () => void;
  onExportPdf: () => void;
  onStartBlank: () => void;
};

/** Dummy data for the builder frame until it is wired to the resume store. As in the design. */
export const builderFrameFixture: BuilderFrameData = {
  appName: "Resumintly",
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
