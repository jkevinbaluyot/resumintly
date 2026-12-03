import { z } from "zod";

export const SECTION_KEYS = ["summary", "education", "experience", "skills"] as const;
export const TEMPLATE_KEYS = ["harvard"] as const;
export const REFERENCES_MODES = ["full", "onRequest"] as const;

export const SectionKeySchema = z.enum(SECTION_KEYS);
export const TemplateKeySchema = z.enum(TEMPLATE_KEYS);
export const ReferencesModeSchema = z.enum(REFERENCES_MODES);

/** The resume format version this app reads and writes. */
export const RESUME_SCHEMA_VERSION = 2;

const DEFAULT_ACCENT_COLOR = "#000000";

/** A `#rrggbb` colour, in any case: the only accent colour the schema accepts. */
export const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export const SettingsSchema = z.object({
  template: TemplateKeySchema.default("harvard"),
  accentColor: z
    .string()
    .regex(HEX_COLOR_PATTERN, { message: "Accent color must be a hex color like #1A2B3C" })
    .default(DEFAULT_ACCENT_COLOR),
  sectionOrder: z.array(SectionKeySchema).refine(
    (order) =>
      order.length === SECTION_KEYS.length &&
      SECTION_KEYS.every((key) => order.includes(key)),
    { message: `Section order must list each of ${SECTION_KEYS.join(", ")} exactly once` },
  ),
});

const SAFE_LINK_SCHEMES = ["http", "https", "mailto"];

/**
 * Whether `url` is safe to use as a link: it has no scheme (e.g. `github.com/ada`) or
 * an http, https or mailto one. Blocks `javascript:`, `data:` and the like. Browsers
 * ignore leading spaces and control characters and any tab or newline in a URL, so
 * those are dropped before reading the scheme.
 */
export function isSafeLinkUrl(url: string): boolean {
  const normalized = url.replace(/^[\u0000- ]+/, "").replace(/[\t\n\r]/g, "");
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(normalized)?.[1];
  return scheme === undefined || SAFE_LINK_SCHEMES.includes(scheme.toLowerCase());
}

export const HeaderLinkSchema = z.object({
  id: z.string(),
  label: z.string().optional(),
  url: z.string().refine(isSafeLinkUrl, {
    message: "Link must be a web address (https://…) or a mailto: link",
  }),
});

export const HeaderSchema = z.object({
  fullName: z.string(),
  email: z.string(),
  phone: z.string(),
  location: z.string(),
  links: z.array(HeaderLinkSchema),
});

export const SummarySchema = z.object({
  visible: z.boolean(),
  text: z.string(),
});

export const EducationItemSchema = z.object({
  id: z.string(),
  school: z.string(),
  location: z.string(),
  degree: z.string(),
  dates: z.string(),
});

export const EducationSchema = z.object({
  visible: z.boolean(),
  items: z.array(EducationItemSchema),
});

/** A bullet has an id so the editor can key, change and remove it while others move or go. */
export const BulletSchema = z.object({
  id: z.string(),
  text: z.string(),
});

export const ExperienceItemSchema = z.object({
  id: z.string(),
  company: z.string(),
  title: z.string(),
  location: z.string(),
  dates: z.string(),
  bullets: z.array(BulletSchema),
});

export const ExperienceSchema = z.object({
  visible: z.boolean(),
  items: z.array(ExperienceItemSchema),
});

/** A skill has an id so the editor can key, change and remove it while others move or go. */
export const SkillSchema = z.object({
  id: z.string(),
  text: z.string(),
});

export const SkillCategorySchema = z.object({
  id: z.string(),
  label: z.string(),
  items: z.array(SkillSchema),
});

export const SkillsSchema = z.object({
  visible: z.boolean(),
  items: z.array(SkillCategorySchema),
});

export const ReferenceItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  title: z.string(),
  company: z.string(),
  email: z.string(),
  phone: z.string(),
});

export const ReferencesSchema = z.object({
  visible: z.boolean(),
  mode: ReferencesModeSchema,
  items: z.array(ReferenceItemSchema),
});

export const ResumeSchema = z.object({
  schemaVersion: z.literal(RESUME_SCHEMA_VERSION),
  settings: SettingsSchema,
  header: HeaderSchema,
  summary: SummarySchema,
  education: EducationSchema,
  experience: ExperienceSchema,
  skills: SkillsSchema,
  references: ReferencesSchema,
});

export type SectionKey = z.infer<typeof SectionKeySchema>;
export type TemplateKey = z.infer<typeof TemplateKeySchema>;
export type ReferencesMode = z.infer<typeof ReferencesModeSchema>;
export type Settings = z.infer<typeof SettingsSchema>;
export type HeaderLink = z.infer<typeof HeaderLinkSchema>;
export type Header = z.infer<typeof HeaderSchema>;
export type EducationItem = z.infer<typeof EducationItemSchema>;
export type Bullet = z.infer<typeof BulletSchema>;
export type ExperienceItem = z.infer<typeof ExperienceItemSchema>;
export type Skill = z.infer<typeof SkillSchema>;
export type SkillCategory = z.infer<typeof SkillCategorySchema>;
export type ReferenceItem = z.infer<typeof ReferenceItemSchema>;
export type Resume = z.infer<typeof ResumeSchema>;
/** Shape accepted by `ResumeSchema.parse`, before defaults are applied. */
export type ResumeInput = z.input<typeof ResumeSchema>;

/**
 * Brings a resume saved or exported under an older `schemaVersion` up to the current one. The
 * single place upgrades go. Not to be confused with persist's store version (`RESUME_STORE_VERSION`).
 * Only shapes it recognises are changed: anything else is left for `ResumeSchema` to reject.
 */
export function migrateResume(data: unknown, fromVersion: number): unknown {
  let resume = data;
  if (fromVersion < 2) resume = giveListTextIds(resume);
  return resume;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

// Each string of `list` becomes `{ id, text }`. Anything else, list or not, is left as it is.
const withIds = (list: unknown): unknown =>
  Array.isArray(list)
    ? list.map((text: unknown) => (typeof text === "string" ? { id: createId(), text } : text))
    : list;

// Each item of `section.items` with `update` applied, when both are objects; otherwise `section` as it is.
function mapItems(section: unknown, update: (item: Record<string, unknown>) => Record<string, unknown>): unknown {
  if (!isRecord(section) || !Array.isArray(section.items)) return section;
  return { ...section, items: section.items.map((item: unknown) => (isRecord(item) ? update(item) : item)) };
}

// Version 1 to 2: each experience bullet and each skill goes from a string to `{ id, text }`.
function giveListTextIds(data: unknown): unknown {
  if (!isRecord(data)) return data;
  const upgraded: Record<string, unknown> = { ...data, schemaVersion: 2 };
  if ("experience" in data) upgraded.experience = mapItems(data.experience, (job) => ({ ...job, bullets: withIds(job.bullets) }));
  if ("skills" in data) upgraded.skills = mapItems(data.skills, (category) => ({ ...category, items: withIds(category.items) }));
  return upgraded;
}

export function createId(): string {
  return crypto.randomUUID();
}

export function createEmptyResume(): Resume {
  return {
    schemaVersion: RESUME_SCHEMA_VERSION,
    settings: {
      template: "harvard",
      accentColor: DEFAULT_ACCENT_COLOR,
      sectionOrder: [...SECTION_KEYS],
    },
    header: { fullName: "", email: "", phone: "", location: "", links: [] },
    summary: { visible: true, text: "" },
    education: { visible: true, items: [] },
    experience: { visible: true, items: [] },
    skills: { visible: true, items: [] },
    references: { visible: true, mode: "full", items: [] },
  };
}
