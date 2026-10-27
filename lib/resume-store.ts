import { persist } from "zustand/middleware";
import { createStore } from "zustand/vanilla";
import { z } from "zod";
import { ResumeSchema, createEmptyResume, createId } from "./resume-schema.ts";
import type { Header, ReferencesMode, Resume, Settings } from "./resume-schema.ts";
import { RESUME_STORAGE_KEY, createResumeStorage, getLocalStorage } from "./resume-storage.ts";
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
};

export type ResumeStoreOptions = {
  initialResume?: Resume;
  /** Where the resume is saved. Defaults to localStorage, or memory only when there is none. */
  storage?: ResumeStorage;
};

/** Version of the persisted shape. Bump it, and handle the old version in `migrate`, when the shape changes. */
export const RESUME_STORE_VERSION = 1;

const BLANK_ITEMS: { [S in ListSectionKey]: (id: string) => SectionItem<S> } = {
  education: (id) => ({ id, school: "", location: "", degree: "", dates: "" }),
  experience: (id) => ({ id, company: "", title: "", location: "", dates: "", bullets: [] }),
  skills: (id) => ({ id, label: "", items: [] }),
  references: (id) => ({ id, name: "", title: "", company: "", email: "", phone: "" }),
};

const PersistedResumeSchema = z.object({ resume: ResumeSchema });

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

export function createResumeStore(options: ResumeStoreOptions = {}) {
  const storage = options.storage ?? createResumeStorage(getLocalStorage());
  return createStore<ResumeState>()(
    persist(
      (set) => ({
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
      }),
      {
        name: RESUME_STORAGE_KEY,
        version: RESUME_STORE_VERSION,
        storage,
        partialize: (state): PersistedResume => ({ resume: state.resume }),
        // No older versions exist yet. Whatever is returned is validated in `merge`.
        migrate: (persistedState: unknown): unknown => persistedState,
        // Runs after `migrate`. Must not throw: a throw would leave the store never hydrated.
        merge: (persistedState, currentState) => {
          if (persistedState === undefined) {
            // Nothing saved keeps the current resume; a saved value that can't be read
            // (already copied to recovery) starts from the empty resume, like a schema failure.
            return storage.lastReadWasUnreadable()
              ? { ...currentState, resume: createEmptyResume() }
              : currentState;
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
