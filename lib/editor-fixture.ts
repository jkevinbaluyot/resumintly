import { exampleResume } from "./example-resume.ts";
import type { HeaderLink, Resume } from "./resume-schema.ts";

/** A Header card field that holds plain text. */
export type HeaderEditorField = Exclude<keyof Resume["header"], "links">;

/** What the Header editor card reports. Links are named by id, as their positions change. */
export type HeaderEditorEvents = {
  onFieldChange: (field: HeaderEditorField, value: string) => void;
  /** A link's typed URL (`{ url }`) or label (`{ label }`). */
  onLinkChange: (id: string, patch: Partial<Omit<HeaderLink, "id">>) => void;
  onAddLink: () => void;
  onRemoveLink: (id: string) => void;
  onMoveLink: (id: string, direction: "up" | "down") => void;
};

/** The data the Header editor card shows, and what it reports. */
export type HeaderEditorProps = HeaderEditorEvents & {
  header: Resume["header"];
  /** A warning to show under a link's URL input, by link id. It never blocks the edit. */
  linkWarnings?: Partial<Record<string, string>>;
};

/** Dummy data for the Header editor card's own tests. As in the design. */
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
