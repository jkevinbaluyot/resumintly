"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { useStore } from "zustand";
import { createResumeStorage, getLocalStorage } from "@/lib/resume-storage";
import { createResumeStore } from "@/lib/resume-store";
import type { ResumeState, ResumeStore } from "@/lib/resume-store";

const ResumeStoreContext = createContext<ResumeStore | null>(null);

/**
 * Holds the resume store for the builder. The saved resume is read from localStorage
 * after mount, so the prerendered HTML and the first client render match; read
 * `useResumeStoreHydrated()` before showing stored data.
 */
export function ResumeStoreProvider({ children }: { children: ReactNode }) {
  const [{ store, storage }] = useState(() => {
    const storage = createResumeStorage(getLocalStorage());
    return { store: createResumeStore({ storage }), storage };
  });

  useEffect(() => {
    void store.persist.rehydrate();
  }, [store]);

  useEffect(() => {
    // Save a pending edit when the tab is closed or reloaded before the autosave delay ends.
    const flush = () => storage.flush();
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, [storage]);

  return <ResumeStoreContext value={store}>{children}</ResumeStoreContext>;
}

function useResumeStoreApi(): ResumeStore {
  const store = useContext(ResumeStoreContext);
  if (store === null) {
    throw new Error("useResumeStore must be used inside <ResumeStoreProvider>.");
  }
  return store;
}

/** Reads a slice of the resume store. Pass a narrow selector. */
export function useResumeStore<T>(selector: (state: ResumeState) => T): T {
  return useStore(useResumeStoreApi(), selector);
}

const notHydratedOnServer = () => false;

/** True once the saved resume has been read from localStorage. False during prerender. */
export function useResumeStoreHydrated(): boolean {
  const store = useResumeStoreApi();
  return useSyncExternalStore(
    store.persist.onFinishHydration,
    store.persist.hasHydrated,
    notHydratedOnServer,
  );
}
