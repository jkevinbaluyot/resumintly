import type { SaveStatus } from "./builder-fixture.ts";
import type { StorageStatus } from "./resume-storage.ts";

// What the builder header says about saving, given how this browser's storage is doing.
// Before the store hydrates (and in the prerendered HTML) the storage status isn't known yet, so it's "pending".
export function saveStatus(storageStatus: StorageStatus, hydrated: boolean): SaveStatus {
  if (!hydrated) return "pending";
  return storageStatus === "ok" ? "saved" : storageStatus;
}
