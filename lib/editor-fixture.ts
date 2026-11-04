import { exampleResume } from "./example-resume.ts";
import type { Resume } from "./resume-schema.ts";

/** The data the Header editor card shows. */
export type HeaderEditorProps = {
  header: Resume["header"];
};

/** Dummy data for the Header editor card until it is wired to the resume store. As in the design. */
export const headerEditorFixture: Resume["header"] = exampleResume.header;
