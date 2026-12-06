import type { ButtonHTMLAttributes, ComponentType, CSSProperties, ReactNode } from "react";
import { ACCENT_PRESETS, type AccentPreset } from "./accent-presets.ts";
import { exampleResume } from "./example-resume.ts";
import type { EducationItem, ExperienceItem, HeaderLink, ReferenceItem, ReferencesMode, Resume } from "./resume-schema.ts";

/** The References modes, re-exported so editor components need not import the schema module. */
export { REFERENCES_MODES } from "./resume-schema.ts";
export type { ReferencesMode };

/** The accent colour presets, re-exported so editor components need not import their module. */
export { ACCENT_PRESETS, type AccentPreset } from "./accent-presets.ts";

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

/**
 * What a sortable list hands each row: the row's node and live drag transform, and its drag handle's.
 * Flat, so the row can take each callback as its own value: the React Compiler's lint reads an object
 * passed to a `ref` as a ref, and then rejects reading its other fields during render.
 */
export type SortableRowBinding = {
  setNode?: (node: HTMLLIElement | null) => void;
  /** Set at runtime, as the row follows the pointer. */
  style?: CSSProperties;
  /** The attributes and listeners that make the handle drag. Given, they turn the grip into a button. */
  handleProps?: ButtonHTMLAttributes<HTMLButtonElement>;
  setHandleNode?: (node: HTMLButtonElement | null) => void;
  /** While a drag is over this row, the side the dragged row will drop on, for the row to draw its drop line. */
  dropIndicator?: "before" | "after";
};

/**
 * A list that lets its rows be dragged into a new order. It draws the <ul> itself, so what the drag library
 * adds around the rows (a live region, instructions) sits outside it.
 */
export type SortableListProps = {
  ids: readonly string[];
  /** The class of the <ul>, as the card draws its plain list. */
  listClassName: string;
  /** A row dropped at a new position, by index. */
  onMove: (from: number, to: number) => void;
  renderItem: (id: string, index: number, binding: SortableRowBinding) => ReactNode;
  /** Drawn after the rows, inside the <ul>, and not sortable: a category's "+ Add" chip. */
  children?: ReactNode;
};

/** A sortable list for a card's rows, and what it reports, injected so editor cards need no drag library. */
export type SortableItems = {
  List: ComponentType<SortableListProps>;
  onMove: (from: number, to: number) => void;
};

/** The data the Header editor card shows, and what it reports. */
export type HeaderEditorProps = HeaderEditorEvents & {
  header: Resume["header"];
  /** A warning to show under a link's URL input, by link id. It never blocks the edit. */
  linkWarnings?: Partial<Record<string, string>>;
  /** Makes the links draggable. Without it they render as a plain list. */
  sortableLinks?: SortableItems;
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

/** Dummy data for the Summary editor card's own tests. As in the design. */
export const summaryEditorFixture: Resume["summary"] = exampleResume.summary;

/** A summary of several sentences, far longer than its one-row field. */
export const summaryEditorLongFixture: Resume["summary"] = {
  ...summaryEditorFixture,
  text: `${summaryEditorFixture.text} Led the migration of a 40-screen design system to React 19 and TypeScript, cut dashboard load time by **38%** through code-splitting, and introduced weekly accessibility reviews across [three product teams](example.com/teams).`,
};

/** A collapsed row of an entry list (Education, Experience, References). */
export type EntryRow = {
  id: string;
  /** The row's main text: the school, or "company · title". */
  primary: string;
  /** The right-aligned text: the dates, or the role for references. */
  secondary: string;
  /** What the row's buttons call it, such as "Brightline Studio · Software Engineer" in "Expand Brightline Studio · Software Engineer". */
  name: string;
};

/** What an entry list reports. Rows are named by id, as their positions change. */
export type EntryListEvents = {
  onExpand: (id: string) => void;
  onMove: (id: string, direction: MoveDirection) => void;
  onAdd: () => void;
};

/** The data an entry list's card shows: whether its section is shown, and its rows. */
export type EntrySectionData = {
  visible: boolean;
  rows: EntryRow[];
  /** The row shown expanded, as `expandedSlot`, instead of collapsed. */
  expandedId?: string;
};

/** The count shown in an entry list's title row: "1 entry", "4 entries". */
export const entryCount = (count: number) => (count === 1 ? "1 entry" : `${count} entries`);

/** The parts that are set, trimmed, joined by " · ": "Acme · CTO", "Acme", or blank when none is. */
export const joinParts = (...parts: string[]) =>
  parts
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" · ");

/**
 * What an education entry's buttons call it, collapsed or expanded: "school · degree" (whichever is set),
 * so two degrees at one school differ. Blank when both are; the buttons then say "untitled entry".
 */
export const educationName = ({ school, degree }: Pick<EducationItem, "school" | "degree">) => joinParts(school, degree);

/** Education rows: the school, then the dates. Named by `educationName`, as the expanded form is. */
export const educationRows = (items: readonly EducationItem[]): EntryRow[] =>
  items.map((item) => ({ id: item.id, primary: item.school.trim(), secondary: item.dates, name: educationName(item) }));

/** Experience rows: "company · title" (whichever is set), then the dates. Named by the same text, so two roles at one company differ. */
export const experienceRows = (items: readonly ExperienceItem[]): EntryRow[] =>
  items.map(({ id, company, title, dates }) => {
    const text = joinParts(company, title);
    return { id, primary: text, secondary: dates, name: text };
  });

/** Dummy rows until the entry lists are wired to the resume store: one per variant. */
export const entryListFixtures = {
  /** The design's Education list. */
  oneRow: educationRows(exampleResume.education.items),
  /** The design's Experience list. */
  fourRows: experienceRows(exampleResume.experience.items),
  /** A school name far wider than its row, which truncates it. */
  longName: educationRows([
    {
      ...exampleResume.education.items[0],
      id: "education-long",
      school: "Polytechnic University of the Philippines College of Computer and Information Sciences, Sta. Mesa Campus",
    },
  ]),
  /** No rows yet: only the add button. */
  empty: [],
} satisfies Record<string, EntryRow[]>;

/** Dummy data for the Education card until it is wired to the resume store. As in the design. */
export const educationEditorFixture: EntrySectionData = {
  visible: exampleResume.education.visible,
  rows: entryListFixtures.oneRow,
};

/** Dummy data for the Experience card until it is wired to the resume store. As in the design, all collapsed. */
export const experienceEditorFixture: EntrySectionData = {
  visible: exampleResume.experience.visible,
  rows: entryListFixtures.fourRows,
};

/**
 * What a reference's buttons call it, collapsed or expanded: "name · company" (whichever is set).
 * Blank when both are; the buttons then say "untitled entry".
 */
export const referenceName = ({ name, company }: Pick<ReferenceItem, "name" | "company">) => joinParts(name, company);

/** Reference rows: "name · company" (whichever is set), then the role, trimmed. Named by `referenceName`, as the expanded form is. Email and phone stay in the form. */
export const referenceRows = (items: readonly ReferenceItem[]): EntryRow[] =>
  items.map((item) => {
    const text = referenceName(item);
    return { id: item.id, primary: text, secondary: item.title.trim(), name: text };
  });

/** What the References card reports: its entry list's events, and the mode picked in its segmented control. */
export type ReferencesEditorEvents = EntryListEvents & {
  onModeChange: (mode: ReferencesMode) => void;
};

/** The data the References card shows: whether its section is shown, its mode and its rows. */
export type ReferencesSectionData = EntrySectionData & {
  /** "full" lists the references; "onRequest" shows "Available upon request" instead. */
  mode: ReferencesMode;
};

/** Dummy data for the References card until it is wired to the resume store. As in the design: both rows, "Show entries". */
export const referencesEditorFixture: ReferencesSectionData = {
  visible: exampleResume.references.visible,
  mode: exampleResume.references.mode,
  rows: referenceRows(exampleResume.references.items),
};

/** The References card with "Available upon request" picked. */
export const referencesEditorOnRequestFixture: ReferencesSectionData = {
  ...referencesEditorFixture,
  mode: "onRequest",
};

/** An expanded experience entry's field that holds plain text. */
export type ExperienceEditorField = Exclude<keyof ExperienceItem, "id" | "bullets">;

/** What an expanded experience entry reports. Bullets are named by id, as their positions change. */
export type ExperienceEntryEvents = {
  onFieldChange: (field: ExperienceEditorField, value: string) => void;
  onBulletChange: (bulletId: string, text: string) => void;
  /** Adds a bullet right after `afterBulletId`, or at the end when none is given. */
  onAddBullet: (afterBulletId?: string) => void;
  onRemoveBullet: (bulletId: string) => void;
  onMoveBullet: (bulletId: string, direction: MoveDirection) => void;
  onCollapse: () => void;
  onRemove: () => void;
};

/** The data an expanded experience entry shows, and what it reports. */
export type ExperienceEntryProps = ExperienceEntryEvents & {
  item: ExperienceItem;
  /** The up and down buttons of its title row: the entry list's `onMove`, for this entry. */
  onMove: (direction: MoveDirection) => void;
  /** Disables the title row's up button, as on the first entry. */
  moveUpDisabled?: boolean;
  /** Disables the title row's down button, as on the last entry. */
  moveDownDisabled?: boolean;
  /** Makes the bullets draggable. Without it they render as a plain list. */
  sortableBullets?: SortableItems;
};

const [northwind] = exampleResume.experience.items;

/** Dummy entries for the expanded experience form until it is wired to the resume store: one per variant. */
export const experienceEntryFixtures = {
  /** The design's Northwind Labs entry, whose second bullet has **bold** markers. */
  threeBullets: northwind,
  /** A single bullet, not typed yet. */
  emptyBullet: { ...northwind, bullets: [{ id: `${northwind.id}-bullet-empty`, text: "" }] },
  /** A bullet whose **bold** markers show as typed, not as bold text. */
  boldBullet: { ...northwind, bullets: [northwind.bullets[1]] },
} satisfies Record<string, ExperienceItem>;

/** What the Skills card reports. Categories and skills are named by id, as their positions change. */
export type SkillsEditorEvents = SectionTitleRowEvents & {
  onLabelChange: (id: string, label: string) => void;
  onSkillChange: (id: string, skillId: string, text: string) => void;
  onAddSkill: (id: string) => void;
  onRemoveSkill: (id: string, skillId: string) => void;
  onAddCategory: () => void;
  onRemoveCategory: (id: string) => void;
  onMoveCategory: (id: string, direction: MoveDirection) => void;
};

/** The data the Skills card shows, and what it reports. Its visibility is `skills.visible`. */
export type SkillsEditorProps = SkillsEditorEvents & {
  skills: Resume["skills"];
  /** Makes the categories draggable. Without it they render as a plain list. */
  sortable?: SortableItems;
  /** Makes each category's skills draggable within it; a move names the category by id. Without it they render as a plain list. */
  sortableSkills?: { List: SortableItems["List"]; onMove: (categoryId: string, from: number, to: number) => void };
};

/** The count shown in the Skills title row: "1 category", "3 categories". */
export const categoryCount = (count: number) => (count === 1 ? "1 category" : `${count} categories`);

/** Dummy data for the Skills card until it is wired to the resume store: one per variant. */
export const skillsEditorFixtures = {
  /** The design's three categories: Languages, Frameworks and Tools. */
  design: exampleResume.skills,
  /** The design's categories, then one with no skills yet: only its "+ Add" chip. */
  emptyCategory: {
    ...exampleResume.skills,
    items: [...exampleResume.skills.items, { id: "skills-soft", label: "Soft skills", items: [] }],
  },
  /** One category with more chips than fit on a line, so they wrap. */
  manyChips: {
    ...exampleResume.skills,
    items: [
      {
        id: "skills-tools-many",
        label: "Tools",
        items: [
          { id: "skills-tools-many-git", text: "Git" },
          { id: "skills-tools-many-docker", text: "Docker" },
          { id: "skills-tools-many-figma", text: "Figma" },
          { id: "skills-tools-many-netlify", text: "Netlify" },
          { id: "skills-tools-many-aws", text: "AWS" },
          { id: "skills-tools-many-kubernetes", text: "Kubernetes" },
          { id: "skills-tools-many-terraform", text: "Terraform" },
          { id: "skills-tools-many-github-actions", text: "GitHub Actions" },
          { id: "skills-tools-many-storybook", text: "Storybook" },
          { id: "skills-tools-many-playwright", text: "Playwright" },
          { id: "skills-tools-many-vite", text: "Vite" },
          { id: "skills-tools-many-webpack", text: "Webpack" },
          { id: "skills-tools-many-postgresql", text: "PostgreSQL" },
          { id: "skills-tools-many-redis", text: "Redis" },
          { id: "skills-tools-many-vitest", text: "Vitest" },
          { id: "skills-tools-many-jira", text: "Jira" },
        ],
      },
    ],
  },
} satisfies Record<string, Resume["skills"]>;

/** An expanded education entry's field: every one holds plain text. */
export type EducationEditorField = Exclude<keyof EducationItem, "id">;

/** What an expanded education entry reports. */
export type EducationEntryEvents = {
  onFieldChange: (field: EducationEditorField, value: string) => void;
  onCollapse: () => void;
  onRemove: () => void;
};

/** The data an expanded education entry shows, and what it reports. */
export type EducationEntryProps = EducationEntryEvents & {
  item: EducationItem;
  /** The up and down buttons of its title row: the entry list's `onMove`, for this entry. */
  onMove: (direction: MoveDirection) => void;
  /** Disables the title row's up button, as on the first entry. */
  moveUpDisabled?: boolean;
  /** Disables the title row's down button, as on the last entry. */
  moveDownDisabled?: boolean;
};

const [diliman] = exampleResume.education.items;

/** Dummy entries for the expanded education form until it is wired to the resume store: one per variant. */
export const educationEntryFixtures = {
  /** The design's University of the Philippines Diliman entry. */
  design: diliman,
  /** A new entry, not typed yet. */
  empty: { id: "education-new", school: "", degree: "", location: "", dates: "" },
} satisfies Record<string, EducationItem>;

/** An expanded reference's field: every one holds plain text. */
export type ReferenceEditorField = Exclude<keyof ReferenceItem, "id">;

/** What an expanded reference reports. */
export type ReferenceEntryEvents = {
  onFieldChange: (field: ReferenceEditorField, value: string) => void;
  onCollapse: () => void;
  onRemove: () => void;
};

/** The data an expanded reference shows, and what it reports. */
export type ReferenceEntryProps = ReferenceEntryEvents & {
  item: ReferenceItem;
  /** The up and down buttons of its title row: the entry list's `onMove`, for this entry. */
  onMove: (direction: MoveDirection) => void;
  /** Disables the title row's up button, as on the first entry. */
  moveUpDisabled?: boolean;
  /** Disables the title row's down button, as on the last entry. */
  moveDownDisabled?: boolean;
};

const [maria] = exampleResume.references.items;

/** Dummy entries for the expanded reference form until it is wired to the resume store: one per variant. */
export const referenceEntryFixtures = {
  /** The design's Maria Santos reference, from sheet 2 of the preview. */
  design: { ...maria },
  /** A new reference, not typed yet. */
  empty: { id: "reference-new", name: "", title: "", company: "", email: "", phone: "" },
} satisfies Record<string, ReferenceItem>;

/** What the Style · Accent colour card reports: a preset picked, Custom picked, or the hex field typed in. */
export type AccentColorEditorEvents = {
  onSelectPreset: (hex: string) => void;
  onCustom: () => void;
  onHexChange: (text: string) => void;
  /** Called when the hex field loses focus. */
  onHexBlur?: () => void;
};

/**
 * The data the Style · Accent colour card shows: the preset swatches, the selected colour's hex (which swatch is pressed)
 * and the hex field's text, kept apart so a half-typed hex never has to be stored as the colour.
 */
export type AccentColorEditorData = {
  presets: readonly AccentPreset[];
  selected: string;
  hexText: string;
  /** An error to show under the hex field, when its text can't be used as the colour. */
  hexError?: string;
  /** A warning to show under the hex field when there's no error, e.g. a colour hard to read on white. */
  hexWarning?: string;
};

export type AccentColorEditorProps = AccentColorEditorEvents & AccentColorEditorData;

/** Dummy data for the Style · Accent colour card until it is wired to the resume store. */
export const accentColorEditorFixtures = {
  /** As in the design: Navy selected. */
  navy: { presets: ACCENT_PRESETS, selected: exampleResume.settings.accentColor, hexText: exampleResume.settings.accentColor },
  /** A colour no preset has, so Custom is selected. */
  custom: { presets: ACCENT_PRESETS, selected: "#0E7490", hexText: "#0E7490" },
} satisfies Record<string, AccentColorEditorData>;
