import { test } from "node:test";
import assert from "node:assert/strict";
import { clearResumeBackup, readResumeBackup, saveResumeBackup } from "./resume-backup.ts";
import { RESUME_BACKUP_KEY } from "./resume-storage.ts";
import { createEmptyResume } from "./resume-schema.ts";
import { exampleResume } from "./example-resume.ts";

/** Map-backed stand-in for the browser's localStorage. */
function createFakeStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    key: (index) => [...data.keys()][index] ?? null,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, String(value));
    },
    removeItem: (key) => {
      data.delete(key);
    },
    clear: () => data.clear(),
  };
}

const denied = () => {
  throw new DOMException("Access denied", "SecurityError");
};

test("a saved backup is read back", () => {
  const local = createFakeStorage();
  assert.equal(saveResumeBackup(exampleResume, local), true);
  assert.deepEqual(readResumeBackup(local), exampleResume);
});

test("a new backup replaces the earlier one", () => {
  const local = createFakeStorage();
  saveResumeBackup(exampleResume, local);
  saveResumeBackup(createEmptyResume(), local);
  assert.deepEqual(readResumeBackup(local), createEmptyResume());
});

test("with no backup, read returns null", () => {
  assert.equal(readResumeBackup(createFakeStorage()), null);
});

test("a backup that is not JSON or not a resume reads as null", () => {
  const local = createFakeStorage();
  local.setItem(RESUME_BACKUP_KEY, "not json");
  assert.equal(readResumeBackup(local), null);
  local.setItem(RESUME_BACKUP_KEY, JSON.stringify({ basics: 1 }));
  assert.equal(readResumeBackup(local), null);
});

test("clear removes the backup", () => {
  const local = createFakeStorage();
  saveResumeBackup(exampleResume, local);
  clearResumeBackup(local);
  assert.equal(readResumeBackup(local), null);
});

test("with no storage, save returns false and read returns null", () => {
  assert.equal(saveResumeBackup(exampleResume, null), false);
  assert.equal(readResumeBackup(null), null);
  assert.doesNotThrow(() => clearResumeBackup(null));
});

test("a storage that throws makes save return false and read null, without throwing", () => {
  const local = createFakeStorage();
  local.setItem = denied;
  local.getItem = denied;
  local.removeItem = denied;
  assert.equal(saveResumeBackup(exampleResume, local), false);
  assert.equal(readResumeBackup(local), null);
  assert.doesNotThrow(() => clearResumeBackup(local));
});
