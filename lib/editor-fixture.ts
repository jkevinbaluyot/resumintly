import { exampleResume } from "./example-resume.ts";
import type { HeaderLink, Resume } from "./resume-schema.ts";

/** A Header card field that holds plain text. */
export type HeaderEditorField = Exclude<keyof Resume["header"], "links">;

/** Which way a section or list item moves in its order. */
export type MoveDirection = "up" | "down";

/** What the Header editor card reports. Links are named by id, as their positions change. */
export type HeaderEditorEvents = {
  onFieldChange: (field: HeaderEditorField, value: string) => void;
  /** A link's typed URL (`{ url }`) or label (`{ label }`). */
  onLinkChange: (id: string, patch: Partial<Omit<HeaderLink, "id">>) => void;
  onAddLink: () => void;
  onRemoveLink: (id: string) => void;
  onMoveLink: (id: string, direction: MoveDirection) => void;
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

/** What a section card's title row shows, besides the icon its card picks. */
export type SectionTitleRow = {
  title: string;
  /** How many items the section holds, as shown: "1 entry", "4 entries", "3 categories". */
  count?: string;
  visible: boolean;
  /** Set for a section that keeps its place at the bottom of the resume. */
  fixed?: "bottom";
};

/** What a section card's title row reports. */
export type SectionTitleRowEvents = {
  onToggleVisible: (next: boolean) => void;
  onMoveSection: (direction: MoveDirection) => void;
};

/** Dummy title rows until they are wired to the resume store: one per variant in the design. */
export const sectionTitleRowFixtures = {
  /** A shown, movable section with no count, as Summary. */
  withoutCount: { title: "Summary", visible: true },
  /** A shown, movable section with a count, as Experience. */
  withCount: { title: "Experience", count: "4 entries", visible: true },
  /** A section fixed at the bottom, as References. */
  fixedBottom: { title: "References", count: "2 entries", visible: true, fixed: "bottom" },
} satisfies Record<string, SectionTitleRow>;

/** What the Summary editor card reports. */
export type SummaryEditorEvents = SectionTitleRowEvents & {
  onSummaryChange: (text: string) => void;
};

/** The data the Summary editor card shows, and what it reports. Its visibility is `summary.visible`. */
export type SummaryEditorProps = SummaryEditorEvents & {
  summary: Resume["summary"];
};

/** Dummy data for the Summary editor card until it is wired to the resume store. As in the design. */
export const summaryEditorFixture: Resume["summary"] = exampleResume.summary;

/** A summary of several sentences, far longer than its one-row field. */
export const summaryEditorLongFixture: Resume["summary"] = {
  ...summaryEditorFixture,
  text: `${summaryEditorFixture.text} Led the migration of a 40-screen design system to React 19 and TypeScript, cut dashboard load time by **38%** through code-splitting, and introduced weekly accessibility reviews across [three product teams](example.com/teams).`,
};
