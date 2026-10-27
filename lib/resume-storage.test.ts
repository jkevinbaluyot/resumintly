import { afterEach, beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { RESUME_STORAGE_KEY, createResumeStorage } from "./resume-storage.ts";
import { createResumeStore } from "./resume-store.ts";
import { createEmptyResume } from "./resume-schema.ts";

/** Map-backed stand-in for the browser's localStorage. */
function createFakeStorage(): Storage & { writes: number } {
  const data = new Map<string, string>();
  return {
    writes: 0,
    get length() {
      return data.size;
    },
    key: (index) => [...data.keys()][index] ?? null,
    getItem: (key) => data.get(key) ?? null,
    setItem(key, value) {
      this.writes += 1;
      data.set(key, String(value));
    },
    removeItem: (key) => {
      data.delete(key);
    },
    clear: () => data.clear(),
  };
}

function storedValue(storage: Storage): unknown {
  const raw = storage.getItem(RESUME_STORAGE_KEY);
  return raw === null ? null : JSON.parse(raw);
}

beforeEach(() => {
  mock.timers.enable({ apis: ["setTimeout"] });
});

afterEach(() => {
  mock.timers.reset();
});

test("an edit is saved to localStorage after 500 ms with no further edits", () => {
  const local = createFakeStorage();
  const store = createResumeStore({ storage: createResumeStorage(local) });

  store.getState().updateHeader({ fullName: "Ada Lovelace" });
  mock.timers.tick(499);
  assert.equal(local.getItem(RESUME_STORAGE_KEY), null);

  mock.timers.tick(1);
  assert.deepEqual(storedValue(local), {
    state: { resume: store.getState().resume },
    version: 1,
  });
});

test("each edit restarts the wait and only the latest resume is written once", () => {
  const local = createFakeStorage();
  const store = createResumeStore({ storage: createResumeStorage(local) });

  store.getState().updateHeader({ fullName: "Ada" });
  mock.timers.tick(400);
  store.getState().updateHeader({ fullName: "Ada Lovelace" });
  mock.timers.tick(400);
  assert.equal(local.writes, 0);

  mock.timers.tick(100);
  assert.equal(local.writes, 1);
  assert.equal(
    (storedValue(local) as { state: { resume: { header: { fullName: string } } } }).state.resume
      .header.fullName,
    "Ada Lovelace",
  );
});

test("flush writes a pending edit immediately", () => {
  const local = createFakeStorage();
  const storage = createResumeStorage(local);
  const store = createResumeStore({ storage });

  store.getState().updateSummary({ text: "Mathematician." });
  storage.flush();
  assert.equal(local.writes, 1);

  mock.timers.tick(500);
  assert.equal(local.writes, 1);
});

test("a store without storage keeps edits in memory without crashing", () => {
  const store = createResumeStore({ storage: createResumeStorage(undefined) });
  store.getState().updateHeader({ fullName: "Ada Lovelace" });
  mock.timers.tick(500);
  assert.equal(store.getState().resume.header.fullName, "Ada Lovelace");
});

test("a reload restores the last saved resume", async () => {
  const local = createFakeStorage();
  const before = createResumeStore({ storage: createResumeStorage(local) });
  before.getState().updateHeader({ fullName: "Ada Lovelace" });
  before.getState().updateSummary({ text: "Mathematician." });
  mock.timers.tick(500);
  const saved = before.getState().resume;

  const after = createResumeStore({ storage: createResumeStorage(local) });
  assert.equal(after.persist.hasHydrated(), false);
  await after.persist.rehydrate();

  assert.equal(after.persist.hasHydrated(), true);
  assert.deepEqual(after.getState().resume, saved);
});

test("rehydrating with nothing saved keeps the empty resume", async () => {
  const local = createFakeStorage();
  const store = createResumeStore({ storage: createResumeStorage(local) });
  await store.persist.rehydrate();

  assert.equal(store.persist.hasHydrated(), true);
  assert.deepEqual(store.getState().resume, createEmptyResume());
});

test("rehydrating does not write the restored resume back", async () => {
  const local = createFakeStorage();
  local.setItem(
    RESUME_STORAGE_KEY,
    JSON.stringify({ state: { resume: createEmptyResume() }, version: 1 }),
  );
  local.writes = 0;
  const store = createResumeStore({ storage: createResumeStorage(local) });

  await store.persist.rehydrate();
  mock.timers.tick(500);
  assert.equal(local.writes, 0);
});
