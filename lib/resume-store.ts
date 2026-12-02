import { persist } from "zustand/middleware";
import { createStore } from "zustand/vanilla";
import { createEmptyResume, createId, isSafeLinkUrl, migrateResume } from "./resume-schema.ts";
import type { Bullet, Header, HeaderLink, ReferencesMode, Resume, Settings, Skill } from "./resume-schema.ts";
import {
  PersistedResumeSchema,
  RESUME_STORAGE_KEY,
  RESUME_STORE_VERSION,
  createResumeStorage,
  getLocalStorage,
} from "./resume-storage.ts";
import type { PersistedResume, ResumeStorage } from "./resume-storage.ts";

/** Resume sections that hold a list of items. */
export type ListSectionKey = "education" | "experience" | "skills" | "references";
/** Resume sections that can be shown or hidden. */
export type ToggleableSectionKey = "summary" | ListSectionKey;
export type SectionItem<S extends ListSectionKey> = Resume[S]["items"][number];

export type ResumeState = {
  resume: Resume;
  /**
   * Counts the times the whole resume was swapped for another (`replaceResume`, `clearResume`,
   * `startBlank`), so UI state about the old resume, such as which entry is open, can reset. Not
   * saved: it starts at 0 on every load.
   */
  replacements: number;
  updateHeader: (patch: Partial<Omit<Header, "links">>) => void;
  /** Appends a blank header link and returns its id. */
  addLink: () => string;
  /**
   * Merges fields into the header link with the given id. The URL is stored exactly as typed; an
   * unsafe one (failing `isSafeLinkUrl`) is ignored, while the rest of the patch still applies.
   */
  updateLink: (id: string, patch: Partial<Omit<HeaderLink, "id">>) => void;
  removeLink: (id: string) => void;
  /** Moves the header link at index `from` to index `to`. Invalid or equal indexes do nothing. */
  moveLink: (from: number, to: number) => void;
  updateSummary: (patch: Partial<Resume["summary"]>) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  setSectionVisible: (section: ToggleableSectionKey, visible: boolean) => void;
  /** Moves the section at index `from` of `settings.sectionOrder` to index `to`. Invalid or equal indexes do nothing. */
  moveSection: (from: number, to: number) => void;
  setReferencesMode: (mode: ReferencesMode) => void;
  /** Appends a blank item and returns its id. */
  addItem: (section: ListSectionKey) => string;
  updateItem: <S extends ListSectionKey>(
    section: S,
    id: string,
    patch: Partial<Omit<SectionItem<S>, "id">>,
  ) => void;
  removeItem: (section: ListSectionKey, id: string) => void;
  /** Moves the item at index `from` to index `to`. Invalid or equal indexes do nothing. */
  moveItem: (section: ListSectionKey, from: number, to: number) => void;
  /**
   * Appends a blank skill to the skill category with the given id and returns its id. An unknown
   * category does nothing and returns undefined.
   */
  addSkill: (categoryId: string) => string | undefined;
  /** Sets the text of a skill in a skill category. Unknown ids do nothing. */
  updateSkill: (categoryId: string, skillId: string, text: string) => void;
  /** Removes a skill from a skill category. Unknown ids do nothing. */
  removeSkill: (categoryId: string, skillId: string) => void;
  /**
   * Moves the skill at index `from` to index `to` in the skill category with the given id. An
   * unknown category or invalid or equal indexes do nothing.
   */
  moveSkill: (categoryId: string, from: number, to: number) => void;
  /**
   * Adds a blank bullet to the experience entry with the given id, right after the bullet
   * `afterBulletId` when it is in that entry, else at the end, and returns its id. An unknown entry
   * does nothing and returns undefined.
   */
  addBullet: (itemId: string, afterBulletId?: string) => string | undefined;
  /** Sets the text of a bullet in an experience entry. Unknown ids do nothing. */
  updateBullet: (itemId: string, bulletId: string, text: string) => void;
  /** Removes a bullet from an experience entry. Unknown ids do nothing. */
  removeBullet: (itemId: string, bulletId: string) => void;
  /**
   * Moves the bullet at index `from` to index `to` in the experience entry with the given id. An
   * unknown entry or invalid or equal indexes do nothing.
   */
  moveBullet: (itemId: string, from: number, to: number) => void;
  /**
   * Resets to the empty resume: deletes the saved resume and its recovery copy, then saves the
   * empty resume right away, so the next load opens it rather than the example.
   */
  clearResume: () => void;
  /**
   * Resets to the empty resume but keeps the current accent colour, then saves it right away.
   * Unlike `clearResume`, the recovery copy is kept.
   */
  startBlank: () => void;
  /**
   * Replaces the whole resume, e.g. with an imported one or the one an import replaced. Saved right
   * away; returns whether that save worked.
   */
  replaceResume: (resume: Resume) => boolean;
};

export type ResumeStoreOptions = {
  initialResume?: Resume;
  /** Where the resume is saved. Defaults to localStorage, or memory only when there is none. */
  storage?: ResumeStorage;
};

const BLANK_ITEMS: { [S in ListSectionKey]: (id: string) => SectionItem<S> } = {
  education: (id) => ({ id, school: "", location: "", degree: "", dates: "" }),
  // One empty bullet to type into, with its own id on every add.
  experience: (id) => ({ id, company: "", title: "", location: "", dates: "", bullets: [{ id: createId(), text: "" }] }),
  skills: (id) => ({ id, label: "", items: [] }),
  references: (id) => ({ id, name: "", title: "", company: "", email: "", phone: "" }),
};

function withItems<S extends ListSectionKey>(
  resume: Resume,
  section: S,
  items: SectionItem<S>[],
): Resume {
  return { ...resume, [section]: { ...resume[section], items } };
}

/**
 * The state with the skills of category `categoryId` replaced by `change(skills)`, or `state` itself
 * when there is no such category or `change` returns undefined (nothing to change).
 */
function withSkills(
  state: { resume: Resume },
  categoryId: string,
  change: (skills: Skill[]) => Skill[] | undefined,
): { resume: Resume } {
  const category = state.resume.skills.items.find((item) => item.id === categoryId);
  const skills = category && change(category.items);
  if (!skills) {
    return state;
  }
  return {
    resume: withItems(
      state.resume,
      "skills",
      state.resume.skills.items.map((item) => (item.id === categoryId ? { ...item, items: skills } : item)),
    ),
  };
}

/**
 * The state with the bullets of experience entry `itemId` replaced by `change(bullets)`, or `state`
 * itself when there is no such entry or `change` returns undefined (nothing to change).
 */
function withBullets(
  state: { resume: Resume },
  itemId: string,
  change: (bullets: Bullet[]) => Bullet[] | undefined,
): { resume: Resume } {
  const entry = state.resume.experience.items.find((item) => item.id === itemId);
  const bullets = entry && change(entry.bullets);
  if (!bullets) {
    return state;
  }
  return {
    resume: withItems(
      state.resume,
      "experience",
      state.resume.experience.items.map((item) => (item.id === itemId ? { ...item, bullets } : item)),
    ),
  };
}

function isIndexOf(items: readonly unknown[], index: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < items.length;
}

/** A copy of `items` with the one at index `from` moved to `to`, or undefined when the indexes are invalid or equal. */
function moved<T>(items: readonly T[], from: number, to: number): T[] | undefined {
  if (from === to || !isIndexOf(items, from) || !isIndexOf(items, to)) {
    return undefined;
  }
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/**
 * Upgrades the saved resume from its own `schemaVersion` (1 when missing) to the current one.
 * Returns the value unchanged when it has no resume, or undefined when an upgrade fails, so
 * validation then rejects it.
 */
function migrateSavedResume(persistedState: unknown): unknown {
  if (typeof persistedState !== "object" || persistedState === null || !("resume" in persistedState)) {
    return persistedState;
  }
  const { resume } = persistedState;
  const schemaVersion =
    typeof resume === "object" && resume !== null && "schemaVersion" in resume ? resume.schemaVersion : undefined;
  try {
    return { ...persistedState, resume: migrateResume(resume, typeof schemaVersion === "number" ? schemaVersion : 1) };
  } catch {
    return undefined;
  }
}

export function createResumeStore(options: ResumeStoreOptions = {}) {
  const storage = options.storage ?? createResumeStorage(getLocalStorage());
  return createStore<ResumeState>()(
    persist(
      (set, _get, api) => ({
        resume: options.initialResume ?? createEmptyResume(),
        replacements: 0,

        updateHeader: (patch) =>
          set((state) => ({
            resume: { ...state.resume, header: { ...state.resume.header, ...patch } },
          })),

        addLink: () => {
          const id = createId();
          set((state) => ({
            resume: {
              ...state.resume,
              header: { ...state.resume.header, links: [...state.resume.header.links, { id, url: "" }] },
            },
          }));
          return id;
        },

        updateLink: (id, patch) =>
          set((state) => {
            const { url, ...rest } = patch;
            const safePatch = url === undefined || isSafeLinkUrl(url) ? patch : rest;
            const links = state.resume.header.links.map((link) => (link.id === id ? { ...link, ...safePatch } : link));
            return { resume: { ...state.resume, header: { ...state.resume.header, links } } };
          }),

        removeLink: (id) =>
          set((state) => {
            const links = state.resume.header.links.filter((link) => link.id !== id);
            return { resume: { ...state.resume, header: { ...state.resume.header, links } } };
          }),

        moveLink: (from, to) =>
          set((state) => {
            const next = moved(state.resume.header.links, from, to);
            if (!next) {
              return state;
            }
            return { resume: { ...state.resume, header: { ...state.resume.header, links: next } } };
          }),

        updateSummary: (patch) =>
          set((state) => ({
            resume: { ...state.resume, summary: { ...state.resume.summary, ...patch } },
          })),

        updateSettings: (patch) =>
          set((state) => ({
            resume: { ...state.resume, settings: { ...state.resume.settings, ...patch } },
          })),

        setSectionVisible: (section, visible) =>
          set((state) => ({
            resume: { ...state.resume, [section]: { ...state.resume[section], visible } },
          })),

        moveSection: (from, to) =>
          set((state) => {
            const next = moved(state.resume.settings.sectionOrder, from, to);
            if (!next) {
              return state;
            }
            return { resume: { ...state.resume, settings: { ...state.resume.settings, sectionOrder: next } } };
          }),

        setReferencesMode: (mode) =>
          set((state) => ({
            resume: { ...state.resume, references: { ...state.resume.references, mode } },
          })),

        addItem: (section) => {
          const id = createId();
          set((state) => ({
            resume: withItems(state.resume, section, [
              ...state.resume[section].items,
              BLANK_ITEMS[section](id),
            ]),
          }));
          return id;
        },

        updateItem: (section, id, patch) =>
          set((state) => {
            const items: SectionItem<typeof section>[] = state.resume[section].items;
            return {
              resume: withItems(
                state.resume,
                section,
                items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
              ),
            };
          }),

        removeItem: (section, id) =>
          set((state) => {
            const items: SectionItem<typeof section>[] = state.resume[section].items;
            return {
              resume: withItems(
                state.resume,
                section,
                items.filter((item) => item.id !== id),
              ),
            };
          }),

        moveItem: (section, from, to) =>
          set((state) => {
            const items: SectionItem<typeof section>[] = state.resume[section].items;
            const next = moved(items, from, to);
            if (!next) {
              return state;
            }
            return { resume: withItems(state.resume, section, next) };
          }),

        addSkill: (categoryId) => {
          // Set only when the category exists, so an unknown one returns no id.
          let id: string | undefined;
          set((state) =>
            withSkills(state, categoryId, (skills) => {
              id = createId();
              return [...skills, { id, text: "" }];
            }),
          );
          return id;
        },

        updateSkill: (categoryId, skillId, text) =>
          set((state) =>
            withSkills(state, categoryId, (skills) =>
              skills.some((skill) => skill.id === skillId)
                ? skills.map((skill) => (skill.id === skillId ? { ...skill, text } : skill))
                : undefined,
            ),
          ),

        removeSkill: (categoryId, skillId) =>
          set((state) =>
            withSkills(state, categoryId, (skills) =>
              skills.some((skill) => skill.id === skillId) ? skills.filter((skill) => skill.id !== skillId) : undefined,
            ),
          ),

        moveSkill: (categoryId, from, to) =>
          set((state) => withSkills(state, categoryId, (skills) => moved(skills, from, to))),

        addBullet: (itemId, afterBulletId) => {
          // Set only when the entry exists, so an unknown one returns no id.
          let id: string | undefined;
          set((state) =>
            withBullets(state, itemId, (bullets) => {
              id = createId();
              const after = bullets.findIndex((bullet) => bullet.id === afterBulletId);
              const at = after === -1 ? bullets.length : after + 1;
              return [...bullets.slice(0, at), { id, text: "" }, ...bullets.slice(at)];
            }),
          );
          return id;
        },

        updateBullet: (itemId, bulletId, text) =>
          set((state) =>
            withBullets(state, itemId, (bullets) =>
              bullets.some((bullet) => bullet.id === bulletId)
                ? bullets.map((bullet) => (bullet.id === bulletId ? { ...bullet, text } : bullet))
                : undefined,
            ),
          ),

        removeBullet: (itemId, bulletId) =>
          set((state) =>
            withBullets(state, itemId, (bullets) =>
              bullets.some((bullet) => bullet.id === bulletId)
                ? bullets.filter((bullet) => bullet.id !== bulletId)
                : undefined,
            ),
          ),

        moveBullet: (itemId, from, to) => set((state) => withBullets(state, itemId, (bullets) => moved(bullets, from, to))),

        replaceResume: (resume) => {
          set((state) => ({ resume, replacements: state.replacements + 1 }));
          // Save now: an import's undo clears the backup straight after, so the restored resume must
          // not wait for the autosave delay, which a crash could cut short.
          return storage.flush();
        },

        clearResume: () => {
          // Before the set: removing cancels a pending autosave of the old resume.
          void api.persist.clearStorage();
          set((state) => ({ resume: createEmptyResume(), replacements: state.replacements + 1 }));
          // With no `resume` key the next load would open the example, so save the empty one now.
          storage.flush();
        },

        startBlank: () => {
          set((state) => {
            const empty = createEmptyResume();
            const { accentColor } = state.resume.settings;
            return {
              resume: { ...empty, settings: { ...empty.settings, accentColor } },
              replacements: state.replacements + 1,
            };
          });
          // Save now, replacing any pending autosave of the old resume.
          storage.flush();
        },
      }),
      {
        name: RESUME_STORAGE_KEY,
        version: RESUME_STORE_VERSION,
        storage,
        partialize: (state): PersistedResume => ({ resume: state.resume }),
        // No older store versions exist yet, and storage rejects newer ones. Persist calls this only
        // when the store version changes, so resume upgrades (keyed on `schemaVersion`) run in `merge`.
        migrate: (persistedState: unknown): unknown => persistedState,
        // Runs after `migrate`, on every load. Must not throw: a throw would leave the store never hydrated.
        merge: (persistedState, currentState) => {
          if (persistedState === undefined) {
            // Nothing saved keeps the current resume.
            return currentState;
          }
          const parsed = PersistedResumeSchema.safeParse(migrateSavedResume(persistedState));
          if (!parsed.success) {
            storage.keepForRecovery();
            return { ...currentState, resume: createEmptyResume() };
          }
          return { ...currentState, resume: parsed.data.resume };
        },
        // The site is a static export: rehydrate from a client effect, not at creation.
        skipHydration: true,
      },
    ),
  );
}

export type ResumeStore = ReturnType<typeof createResumeStore>;
