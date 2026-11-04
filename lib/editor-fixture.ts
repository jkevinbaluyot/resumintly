import { exampleResume } from "./example-resume.ts";
import type { Resume } from "./resume-schema.ts";

/** The data the Header editor card shows. */
export type HeaderEditorProps = {
  header: Resume["header"];
};

/** Dummy data for the Header editor card until it is wired to the resume store. As in the design. */
export const headerEditorFixture: Resume["header"] = exampleResume.header;

/** No links yet: only the add button under the Links heading. */
export const headerEditorNoLinksFixture: Resume["header"] = {
  ...headerEditorFixture,
  links: [],
};

/** A first link too long for its input, which truncates it. */
export const headerEditorLongUrlFixture: Resume["header"] = {
  ...headerEditorFixture,
  links: [
    {
      id: "link-long",
      url: "portfolio.example.com/projects/design-systems/case-studies/northwind-labs/component-library-migration-to-react",
    },
    ...headerEditorFixture.links,
  ],
};
