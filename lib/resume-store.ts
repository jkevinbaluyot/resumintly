import { persist } from "zustand/middleware";
import { createStore } from "zustand/vanilla";
import { createEmptyResume, createId } from "./resume-schema.ts";
import type { Header, ReferencesMode, Resume, Settings } from "./resume-schema.ts";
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
  updateHeader: (patch: Partial<Omit<Header, "links">>) => void;
  updateSummary: (patch: Partial<Resume["summary"]>) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  setSectionVisible: (section: ToggleableSectionKey, visible: boolean) => void;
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
   * Resets to the empty resume: deletes the saved resume and its recovery copy, then saves the
   * empty resume right away, so the next load opens it rather than the example.
   */
  clearResume: () => void;
  /**
   * Resets to the empty resume but keeps the current accent colour, then saves it right away.
   * Unlike `clearResume`, the recovery copy is kept.
   */
  startBlank: () => void;
  /** Replaces the whole resume, e.g. with an imported one. Saved like any other edit. */
  replaceResume: (resume: Resume) => void;
};

export type ResumeStoreOptions = {
  initialResume?: Resume;
  /** Where the resume is saved. Defaults to localStorage, or memory only when there is none. */
  storage?: ResumeStorage;
};

const BLANK_ITEMS: { [S in ListSectionKey]: (id: string) => SectionItem<S> } = {
  education: (id) => ({ id, school: "", location: "", degree: "", dates: "" }),
  experience: (id) => ({ id, company: "", title: "", location: "", dates: "", bullets: [] }),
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

function isIndexOf(items: readonly unknown[], index: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < items.length;
}

/**
 * Brings a resume saved or exported under an older `schemaVersion` up to the current one. The
 * single place future upgrades go; version 1 is current, so it changes nothing. Not to be confused
 * with persist's store version (`RESUME_STORE_VERSION`).
 */
export function migrateResume(data: unknown, fromVersion: number): unknown {
  // Upgrades for `fromVersion` below the current version go here.
  void fromVersion;
  return data;
}

export function createResumeStore(options: ResumeStoreOptions = {}) {
  const storage = options.storage ?? createResumeStorage(getLocalStorage());
  return createStore<ResumeState>()(
    persist(
      (set, _get, api) => ({
        resume: options.initialResume ?? createEmptyResume(),

        updateHeader: (patch) =>
          set((state) => ({
            resume: { ...state.resume, header: { ...state.resume.header, ...patch } },
          })),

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
            if (from === to || !isIndexOf(items, from) || !isIndexOf(items, to)) {
              return state;
            }
            const next = [...items];
            const [moved] = next.splice(from, 1);
            next.splice(to, 0, moved);
            return { resume: withItems(state.resume, section, next) };
          }),

        replaceResume: (resume) => set({ resume }),

        clearResume: () => {
          // Before the set: removing cancels a pending autosave of the old resume.
          void api.persist.clearStorage();
          set({ resume: createEmptyResume() });
          // With no `resume` key the next load would open the example, so save the empty one now.
          storage.flush();
        },

        startBlank: () => {
          set((state) => {
            const empty = createEmptyResume();
            const { accentColor } = state.resume.settings;
            return { resume: { ...empty, settings: { ...empty.settings, accentColor } } };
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
        // No older versions exist yet, and storage rejects newer ones.
        // Whatever is returned is validated in `merge`.
        // `version` here is the store's, not the resume's `schemaVersion`, which is read from the data.
        migrate: (persistedState: unknown): unknown => {
          if (typeof persistedState !== "object" || persistedState === null || !("resume" in persistedState)) {
            return persistedState;
          }
          const { resume } = persistedState;
          const schemaVersion =
            typeof resume === "object" && resume !== null && "schemaVersion" in resume ? resume.schemaVersion : undefined;
          return {
            ...persistedState,
            resume: migrateResume(resume, typeof schemaVersion === "number" ? schemaVersion : 1),
          };
        },
        // Runs after `migrate`. Must not throw: a throw would leave the store never hydrated.
        merge: (persistedState, currentState) => {
          if (persistedState === undefined) {
            // Nothing saved keeps the current resume.
            return currentState;
          }
          const parsed = PersistedResumeSchema.safeParse(persistedState);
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
