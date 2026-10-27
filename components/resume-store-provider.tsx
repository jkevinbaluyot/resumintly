"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { useStore } from "zustand";
import { createResumeStorage, getLocalStorage } from "@/lib/resume-storage";
import type { ResumeStorage, StorageStatus } from "@/lib/resume-storage";
import { createResumeStore } from "@/lib/resume-store";
import type { ResumeState, ResumeStore } from "@/lib/resume-store";

type ResumeStoreContextValue = { store: ResumeStore; storage: ResumeStorage };

const ResumeStoreContext = createContext<ResumeStoreContextValue | null>(null);

/**
 * Holds the resume store for the builder. The saved resume is read from localStorage
 * after mount, so the prerendered HTML and the first client render match; read
 * `useResumeStoreHydrated()` before showing stored data.
 */
export function ResumeStoreProvider({ children }: { children: ReactNode }) {
  const [value] = useState(() => {
    const storage = createResumeStorage(getLocalStorage());
    return { store: createResumeStore({ storage }), storage };
  });

  const { store, storage } = value;

  useEffect(() => {
    void store.persist.rehydrate();
  }, [store]);

  useEffect(() => {
    // Save a pending edit when the tab is hidden, closed or reloaded before the autosave delay ends.
    const flush = () => storage.flush();
    const flushWhenHidden = () => {
      if (document.visibilityState === "hidden") {
        storage.flush();
      }
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flushWhenHidden);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flushWhenHidden);
    };
  }, [storage]);

  return <ResumeStoreContext value={value}>{children}</ResumeStoreContext>;
}

function useResumeStoreContext(): ResumeStoreContextValue {
  const value = useContext(ResumeStoreContext);
  if (value === null) {
    throw new Error("useResumeStore must be used inside <ResumeStoreProvider>.");
  }
  return value;
}

function useResumeStoreApi(): ResumeStore {
  return useResumeStoreContext().store;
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

const okOnServer = (): StorageStatus => "ok";

/** "unavailable" while edits can't be saved to localStorage. Always "ok" during prerender. */
export function useStorageStatus(): StorageStatus {
  const { storage } = useResumeStoreContext();
  return useSyncExternalStore(storage.subscribe, storage.getStatus, okOnServer);
}
