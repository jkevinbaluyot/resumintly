import type { SaveStatus } from "./builder-fixture.ts";
import type { StorageStatus } from "./resume-storage.ts";

// What the builder header says about saving, given how this browser's storage is doing.
export function saveStatus(storageStatus: StorageStatus): SaveStatus {
  return storageStatus === "ok" ? "saved" : storageStatus;
}
