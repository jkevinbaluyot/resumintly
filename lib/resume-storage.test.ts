import { afterEach, beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { RESUME_BACKUP_KEY, RESUME_RECOVERY_KEY, RESUME_STORAGE_KEY, createResumeStorage } from "./resume-storage.ts";
import { createResumeStore } from "./resume-store.ts";
import { createEmptyResume } from "./resume-schema.ts";
import { exampleResume } from "./example-resume.ts";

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

test('a resume already saved under the "resume" key still loads', async () => {
  const local = createFakeStorage();
  const saved = createEmptyResume();
  saved.header.fullName = "Ada Lovelace";
  saved.summary.text = "Mathematician.";
  // Literal on purpose: browsers hold resumes under this key, so changing it would orphan them.
  local.setItem("resume", JSON.stringify({ state: { resume: saved }, version: 1 }));
  const store = createResumeStore({ storage: createResumeStorage(local) });

  await store.persist.rehydrate();

  assert.deepEqual(store.getState().resume, saved);
  assert.equal(local.getItem(RESUME_RECOVERY_KEY), null);
});

test("a resume saved by schema version 1 loads with ids on its string bullets and skills", async () => {
  const local = createFakeStorage();
  const versionOne = {
    ...exampleResume,
    schemaVersion: 1,
    experience: {
      ...exampleResume.experience,
      items: exampleResume.experience.items.map((job) => ({ ...job, bullets: job.bullets.map(({ text }) => text) })),
    },
    skills: {
      ...exampleResume.skills,
      items: exampleResume.skills.items.map((category) => ({ ...category, items: category.items.map(({ text }) => text) })),
    },
  };
  local.setItem(RESUME_STORAGE_KEY, JSON.stringify({ state: { resume: versionOne }, version: 1 }));
  const store = createResumeStore({ storage: createResumeStorage(local) });

  await store.persist.rehydrate();

  const { resume } = store.getState();
  assert.equal(resume.schemaVersion, 2);
  assert.deepEqual(
    resume.skills.items.map((category) => category.items.map(({ text }) => text)),
    versionOne.skills.items.map((category) => category.items),
  );
  assert.deepEqual(
    resume.experience.items.map((job) => job.bullets.map(({ text }) => text)),
    versionOne.experience.items.map((job) => job.bullets),
  );
  assert.equal(local.getItem(RESUME_RECOVERY_KEY), null, "the version 1 resume was treated as unreadable");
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

test("an edit made before rehydrating does not overwrite the saved resume", async () => {
  const local = createFakeStorage();
  const saved = createEmptyResume();
  saved.header.fullName = "Ada Lovelace";
  local.setItem(RESUME_STORAGE_KEY, JSON.stringify({ state: { resume: saved }, version: 1 }));
  local.writes = 0;
  const store = createResumeStore({ storage: createResumeStorage(local) });

  store.getState().addItem("skills");
  await store.persist.rehydrate();
  mock.timers.tick(500);

  assert.deepEqual(store.getState().resume, saved);
  assert.equal(local.writes, 0);
  assert.deepEqual(storedValue(local), { state: { resume: saved }, version: 1 });
});

test("a valid resume saved under version 0 is restored and saved again as version 1", async () => {
  const local = createFakeStorage();
  const saved = createEmptyResume();
  saved.header.fullName = "Ada Lovelace";
  local.setItem(RESUME_STORAGE_KEY, JSON.stringify({ state: { resume: saved }, version: 0 }));
  const store = createResumeStore({ storage: createResumeStorage(local) });

  await store.persist.rehydrate();
  assert.deepEqual(store.getState().resume, saved);

  mock.timers.tick(500);
  assert.deepEqual(storedValue(local), { state: { resume: saved }, version: 1 });
  assert.equal(local.getItem(RESUME_RECOVERY_KEY), null);
});

test("a value saved by a newer version is kept in the main key until the next edit", async () => {
  const local = createFakeStorage();
  const raw = JSON.stringify({ state: { doc: { name: "Ada" } }, version: 2 });
  local.setItem(RESUME_STORAGE_KEY, raw);
  const store = createResumeStore({ storage: createResumeStorage(local) });

  await store.persist.rehydrate();
  mock.timers.tick(500);

  assert.deepEqual(store.getState().resume, createEmptyResume());
  assert.equal(local.getItem(RESUME_STORAGE_KEY), raw);
  assert.equal(local.getItem(RESUME_RECOVERY_KEY), raw);
});

const validSaved =JSON.stringify({ state: { resume: createEmptyResume() }, version: 1 });

const badStoredValues: [string, string][] = [
  ["invalid JSON", '{"state": {"resume": '],
  [
    "a resume with the wrong schemaVersion",
    JSON.stringify({ state: { resume: { ...createEmptyResume(), schemaVersion: 3 } }, version: 1 }),
  ],
  [
    "a resume missing a field",
    // JSON.stringify drops the undefined header.
    JSON.stringify({ state: { resume: { ...createEmptyResume(), header: undefined } }, version: 1 }),
  ],
  ["an older version whose state is not a resume", JSON.stringify({ state: { name: "Ada" }, version: 0 })],
  [
    "a valid resume saved by a newer version",
    JSON.stringify({ state: { resume: createEmptyResume() }, version: 2 }),
  ],
  ["a number instead of an object", "42"],
  ["JSON null", "null"],
  ["an empty object", "{}"],
  ["state that is not an object", JSON.stringify({ state: "resume", version: 1 })],
];

for (const [label, raw] of badStoredValues) {
  test(`rehydrating ${label} starts from the empty resume and keeps the raw value`, async () => {
    const local = createFakeStorage();
    local.setItem(RESUME_STORAGE_KEY, raw);
    const store = createResumeStore({ storage: createResumeStorage(local) });
    let finished = 0;
    store.persist.onFinishHydration(() => {
      finished += 1;
    });

    await store.persist.rehydrate();

    assert.equal(store.persist.hasHydrated(), true);
    assert.equal(finished, 1);
    assert.deepEqual(store.getState().resume, createEmptyResume());
    assert.equal(local.getItem(RESUME_RECOVERY_KEY), raw);
  });

  test(`after rehydrating ${label}, the next autosave overwrites it but recovery keeps it`, async () => {
    const local = createFakeStorage();
    local.setItem(RESUME_STORAGE_KEY, raw);
    const store = createResumeStore({ storage: createResumeStorage(local) });
    await store.persist.rehydrate();

    store.getState().updateHeader({ fullName: "Ada Lovelace" });
    mock.timers.tick(500);

    assert.deepEqual(storedValue(local), {
      state: { resume: store.getState().resume },
      version: 1,
    });
    assert.equal(local.getItem(RESUME_RECOVERY_KEY), raw);
  });

  test(`a store started from the example resume resets to the empty resume when the saved value is ${label}`, async () => {
    const local = createFakeStorage();
    local.setItem(RESUME_STORAGE_KEY, raw);
    const store = createResumeStore({ initialResume: exampleResume, storage: createResumeStorage(local) });

    await store.persist.rehydrate();

    assert.deepEqual(store.getState().resume, createEmptyResume());
    assert.equal(local.getItem(RESUME_RECOVERY_KEY), raw);
  });
}

test("a store started from a given resume keeps it when nothing is saved", async () => {
  const initialResume = createEmptyResume();
  initialResume.header.fullName = "Ada Lovelace";
  const store = createResumeStore({ initialResume, storage: createResumeStorage(createFakeStorage()) });

  await store.persist.rehydrate();

  assert.deepEqual(store.getState().resume, initialResume);
});

test("a store started from the example resume holds it when no resume key is stored, without saving it", async () => {
  const local = createFakeStorage();
  const store = createResumeStore({ initialResume: exampleResume, storage: createResumeStorage(local) });

  await store.persist.rehydrate();
  mock.timers.tick(500);

  assert.deepEqual(store.getState().resume, exampleResume);
  assert.equal(local.getItem(RESUME_STORAGE_KEY), null);
});

test("a store started from the example resume restores the saved resume instead", async () => {
  const local = createFakeStorage();
  const saved = createEmptyResume();
  saved.header.fullName = "Ada Lovelace";
  local.setItem(RESUME_STORAGE_KEY, JSON.stringify({ state: { resume: saved }, version: 1 }));
  const store = createResumeStore({ initialResume: exampleResume, storage: createResumeStorage(local) });

  await store.persist.rehydrate();

  assert.deepEqual(store.getState().resume, saved);
});

test("a newer bad value replaces an older one in the recovery key", async () => {
  const local = createFakeStorage();
  local.setItem(RESUME_RECOVERY_KEY, "older");
  local.setItem(RESUME_STORAGE_KEY, "newer");
  const store = createResumeStore({ storage: createResumeStorage(local) });
  await store.persist.rehydrate();
  assert.equal(local.getItem(RESUME_RECOVERY_KEY), "newer");
});

test("rehydrating a valid resume leaves the recovery key alone", async () => {
  const local = createFakeStorage();
  local.setItem(RESUME_STORAGE_KEY, validSaved);
  const store = createResumeStore({ storage: createResumeStorage(local) });
  await store.persist.rehydrate();
  assert.equal(local.getItem(RESUME_RECOVERY_KEY), null);
});

test("a failing recovery write does not stop hydration", async () => {
  const local = createFakeStorage();
  local.setItem(RESUME_STORAGE_KEY, "not json");
  const setItem = local.setItem.bind(local);
  local.setItem = (key, value) => {
    if (key === RESUME_RECOVERY_KEY) {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    }
    setItem(key, value);
  };
  const store = createResumeStore({ storage: createResumeStorage(local) });

  await store.persist.rehydrate();

  assert.equal(store.persist.hasHydrated(), true);
  assert.deepEqual(store.getState().resume, createEmptyResume());
});

test("while the raw value can't be copied to recovery, autosave does not overwrite it", async () => {
  const local = createFakeStorage();
  local.setItem(RESUME_STORAGE_KEY, "not json");
  let recoveryFails = true;
  const setItem = local.setItem.bind(local);
  local.setItem = (key, value) => {
    if (key === RESUME_RECOVERY_KEY && recoveryFails) {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    }
    setItem(key, value);
  };
  const storage = createResumeStorage(local);
  const store = createResumeStore({ storage });
  await store.persist.rehydrate();

  store.getState().updateHeader({ fullName: "Ada" });
  mock.timers.tick(500);

  assert.equal(local.getItem(RESUME_STORAGE_KEY), "not json");
  assert.equal(local.getItem(RESUME_RECOVERY_KEY), null);
  assert.equal(storage.getStatus(), "unavailable");
  assert.equal(store.getState().resume.header.fullName, "Ada");

  recoveryFails = false;
  store.getState().updateHeader({ fullName: "Ada Lovelace" });
  mock.timers.tick(500);

  assert.equal(local.getItem(RESUME_RECOVERY_KEY), "not json");
  assert.deepEqual(storedValue(local), {
    state: { resume: store.getState().resume },
    version: 1,
  });
  assert.equal(storage.getStatus(), "recovered", "the copy made by a later write was never reported");

  store.getState().updateHeader({ fullName: "Ada King" });
  mock.timers.tick(500);
  assert.equal(storage.getStatus(), "ok");
});

test("clearResume resets to the empty resume, saves it and deletes the recovery copy", async () => {
  const local = createFakeStorage();
  local.setItem(RESUME_RECOVERY_KEY, "older bad value");
  const store = createResumeStore({ initialResume: exampleResume, storage: createResumeStorage(local) });
  store.getState().updateHeader({ fullName: "Ada Lovelace" });
  mock.timers.tick(500);

  store.getState().updateSummary({ text: "Pending edit." });
  store.getState().clearResume();

  assert.deepEqual(store.getState().resume, createEmptyResume());
  assert.deepEqual(storedValue(local), { state: { resume: createEmptyResume() }, version: 1 });
  assert.equal(local.getItem(RESUME_RECOVERY_KEY), null);
  mock.timers.tick(500);
  assert.deepEqual(storedValue(local), { state: { resume: createEmptyResume() }, version: 1 });

  const reloaded = createResumeStore({ initialResume: exampleResume, storage: createResumeStorage(local) });
  await reloaded.persist.rehydrate();
  assert.deepEqual(reloaded.getState().resume, createEmptyResume());
});

test("clearResume deletes the import backup, startBlank keeps it", () => {
  const local = createFakeStorage();
  local.setItem(RESUME_BACKUP_KEY, "backup");
  const store = createResumeStore({ initialResume: exampleResume, storage: createResumeStorage(local) });

  store.getState().startBlank();
  assert.equal(local.getItem(RESUME_BACKUP_KEY), "backup");

  store.getState().clearResume();
  assert.equal(local.getItem(RESUME_BACKUP_KEY), null);
});

test("edits after clearResume are saved again", () => {
  const local = createFakeStorage();
  const store = createResumeStore({ storage: createResumeStorage(local) });

  store.getState().clearResume();
  store.getState().updateHeader({ fullName: "Ada" });
  mock.timers.tick(500);

  assert.deepEqual(storedValue(local), {
    state: { resume: store.getState().resume },
    version: 1,
  });
});

test("after clearResume, a raw value that could not be copied to recovery is not kept for later", async () => {
  const local = createFakeStorage();
  local.setItem(RESUME_STORAGE_KEY, "not json");
  const setItem = local.setItem.bind(local);
  local.setItem = (key, value) => {
    if (key === RESUME_RECOVERY_KEY) {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    }
    setItem(key, value);
  };
  const storage = createResumeStorage(local);
  const store = createResumeStore({ storage });
  await store.persist.rehydrate();

  store.getState().clearResume();
  assert.equal(storage.getStatus(), "ok");
  store.getState().updateHeader({ fullName: "Ada" });
  mock.timers.tick(500);

  assert.equal(local.getItem(RESUME_RECOVERY_KEY), null);
  assert.deepEqual(storedValue(local), {
    state: { resume: store.getState().resume },
    version: 1,
  });
});

test("startBlank saves the empty resume with the kept accent right away and keeps the recovery copy", async () => {
  const local = createFakeStorage();
  local.setItem(RESUME_RECOVERY_KEY, "older bad value");
  const store = createResumeStore({ initialResume: exampleResume, storage: createResumeStorage(local) });
  store.getState().updateSettings({ accentColor: "#1A2B3C" });
  mock.timers.tick(500);

  store.getState().updateSummary({ text: "Pending edit." });
  store.getState().startBlank();

  const empty = createEmptyResume();
  const expected = { ...empty, settings: { ...empty.settings, accentColor: "#1A2B3C" } };
  assert.deepEqual(store.getState().resume, expected);
  assert.deepEqual(storedValue(local), { state: { resume: expected }, version: 1 });
  assert.equal(local.getItem(RESUME_RECOVERY_KEY), "older bad value");
  mock.timers.tick(500);
  assert.deepEqual(storedValue(local), { state: { resume: expected }, version: 1 });

  const reloaded = createResumeStore({ initialResume: exampleResume, storage: createResumeStorage(local) });
  await reloaded.persist.rehydrate();
  assert.deepEqual(reloaded.getState().resume, expected);
});

test("replaceResume saves the new resume right away", () => {
  const local = createFakeStorage();
  const store = createResumeStore({ initialResume: exampleResume, storage: createResumeStorage(local) });
  const next = createEmptyResume();
  next.header.fullName = "Imported Person";

  store.getState().updateSummary({ text: "Pending edit." });
  store.getState().replaceResume(next);

  assert.deepEqual(storedValue(local), { state: { resume: next }, version: 1 });
  mock.timers.tick(500);
  assert.deepEqual(storedValue(local), { state: { resume: next }, version: 1 });
});

test("clearResume without localStorage resets the resume without crashing", () => {
  const store = createResumeStore({ storage: createResumeStorage(undefined) });
  store.getState().updateHeader({ fullName: "Ada Lovelace" });
  assert.doesNotThrow(() => store.getState().clearResume());
  assert.deepEqual(store.getState().resume, createEmptyResume());
});

test("without localStorage the status is unavailable and edits live in memory", () => {
  const storage = createResumeStorage(undefined);
  const store = createResumeStore({ storage });

  store.getState().updateHeader({ fullName: "Ada Lovelace" });
  mock.timers.tick(500);

  assert.equal(storage.getStatus(), "unavailable");
  assert.equal(store.getState().resume.header.fullName, "Ada Lovelace");
});

test("with working localStorage the status starts ok", () => {
  assert.equal(createResumeStorage(createFakeStorage()).getStatus(), "ok");
});

test("a localStorage whose reads throw hydrates to the empty resume and is unavailable", async () => {
  const local = createFakeStorage();
  local.getItem = () => {
    throw new DOMException("Access denied", "SecurityError");
  };
  const storage = createResumeStorage(local);
  const store = createResumeStore({ storage });

  await store.persist.rehydrate();

  assert.equal(store.persist.hasHydrated(), true);
  assert.deepEqual(store.getState().resume, createEmptyResume());
  assert.equal(storage.getStatus(), "unavailable");
});

function createFullStorage(): Storage & { writes: number; full: boolean } {
  const local = Object.assign(createFakeStorage(), { full: true });
  const setItem = local.setItem.bind(local);
  local.setItem = (key, value) => {
    if (local.full) {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    }
    setItem(key, value);
  };
  return local;
}

test("a full localStorage does not throw from the autosave timer and keeps the edit in memory", () => {
  const local = createFullStorage();
  const storage = createResumeStorage(local);
  const store = createResumeStore({ storage });
  const statuses: string[] = [];
  storage.subscribe(() => statuses.push(storage.getStatus()));

  store.getState().updateHeader({ fullName: "Ada Lovelace" });
  assert.doesNotThrow(() => mock.timers.tick(500));

  assert.equal(storage.getStatus(), "unavailable");
  assert.deepEqual(statuses, ["saving", "unavailable"]);
  assert.equal(store.getState().resume.header.fullName, "Ada Lovelace");
  assert.equal(local.getItem(RESUME_STORAGE_KEY), null);
});

test("a full localStorage does not throw from flush", () => {
  const local = createFullStorage();
  const storage = createResumeStorage(local);
  const store = createResumeStore({ storage });

  store.getState().updateHeader({ fullName: "Ada Lovelace" });
  assert.doesNotThrow(() => storage.flush());
  assert.equal(storage.getStatus(), "unavailable");
});

test("a later successful write sets the status back to ok", () => {
  const local = createFullStorage();
  const storage = createResumeStorage(local);
  const store = createResumeStore({ storage });
  const statuses: string[] = [];
  const unsubscribe = storage.subscribe(() => statuses.push(storage.getStatus()));

  store.getState().updateHeader({ fullName: "Ada" });
  mock.timers.tick(500);
  local.full = false;
  store.getState().updateHeader({ fullName: "Ada Lovelace" });
  mock.timers.tick(500);

  assert.equal(storage.getStatus(), "ok");
  assert.deepEqual(statuses, ["saving", "unavailable", "ok"]);
  assert.deepEqual(storedValue(local), {
    state: { resume: store.getState().resume },
    version: 1,
  });

  unsubscribe();
  local.full = true;
  store.getState().updateHeader({ fullName: "Ada" });
  mock.timers.tick(500);
  assert.deepEqual(statuses, ["saving", "unavailable", "ok"]);
});

test("an edit waiting to be written sets the status to saving, and the write sets it back to ok", () => {
  const local = createFakeStorage();
  const storage = createResumeStorage(local);
  const store = createResumeStore({ storage });
  const statuses: string[] = [];
  storage.subscribe(() => statuses.push(storage.getStatus()));

  store.getState().updateHeader({ fullName: "Ada" });
  assert.equal(storage.getStatus(), "saving");
  mock.timers.tick(499);
  assert.equal(storage.getStatus(), "saving");
  mock.timers.tick(1);
  assert.equal(storage.getStatus(), "ok");

  store.getState().updateHeader({ fullName: "Ada Lovelace" });
  assert.equal(storage.getStatus(), "saving");
  storage.flush();
  assert.equal(storage.getStatus(), "ok");
  assert.deepEqual(statuses, ["saving", "ok", "saving", "ok"]);
});

test("after a failed write, the status stays unavailable while the next edit waits to be written", () => {
  const local = createFullStorage();
  const storage = createResumeStorage(local);
  const store = createResumeStore({ storage });

  store.getState().updateHeader({ fullName: "Ada" });
  mock.timers.tick(500);
  assert.equal(storage.getStatus(), "unavailable");

  store.getState().updateHeader({ fullName: "Ada Lovelace" });
  assert.equal(storage.getStatus(), "unavailable");
});

test("a read drops a pending edit and its saving status", async () => {
  const storage = createResumeStorage(createFakeStorage());
  const store = createResumeStore({ storage });

  store.getState().updateHeader({ fullName: "Ada" });
  assert.equal(storage.getStatus(), "saving");
  await store.persist.rehydrate();
  assert.equal(storage.getStatus(), "unsaved");
});

test("a read that finds no saved resume sets the status to unsaved until a write works", async () => {
  const local = createFakeStorage();
  const storage = createResumeStorage(local);
  const store = createResumeStore({ storage });
  await store.persist.rehydrate();
  assert.equal(storage.getStatus(), "unsaved");

  store.getState().updateHeader({ fullName: "Ada" });
  assert.equal(storage.getStatus(), "saving");
  mock.timers.tick(500);
  assert.equal(storage.getStatus(), "ok");
  assert.notEqual(local.getItem(RESUME_STORAGE_KEY), null);
});

test("a read that restores the saved resume sets the status to ok", async () => {
  const local = createFakeStorage();
  local.setItem(RESUME_STORAGE_KEY, JSON.stringify({ state: { resume: createEmptyResume() }, version: 1 }));
  const storage = createResumeStorage(local);
  await createResumeStore({ storage }).persist.rehydrate();
  assert.equal(storage.getStatus(), "ok");
});

test("a saved value that can't be restored sets the status to recovered until the next write works", async () => {
  const local = createFakeStorage();
  local.setItem(RESUME_STORAGE_KEY, "not json");
  const storage = createResumeStorage(local);
  const store = createResumeStore({ storage });
  await store.persist.rehydrate();
  assert.equal(local.getItem(RESUME_RECOVERY_KEY), "not json");
  assert.equal(storage.getStatus(), "recovered");

  store.getState().updateHeader({ fullName: "Ada" });
  assert.equal(storage.getStatus(), "recovered", "an edit not yet written cleared the recovery status");
  mock.timers.tick(500);
  assert.equal(storage.getStatus(), "ok");
  assert.equal(local.getItem(RESUME_RECOVERY_KEY), "not json");
});

test("a saved value that can't be restored, whose first write fails, goes from recovered to unavailable", async () => {
  const local = createFakeStorage();
  local.setItem(RESUME_STORAGE_KEY, "not json");
  const storage = createResumeStorage(local);
  const store = createResumeStore({ storage });
  await store.persist.rehydrate();
  assert.equal(storage.getStatus(), "recovered");

  local.setItem = () => {
    throw new DOMException("Quota exceeded", "QuotaExceededError");
  };
  store.getState().updateHeader({ fullName: "Ada" });
  mock.timers.tick(500);

  assert.equal(storage.getStatus(), "unavailable");
  assert.equal(local.getItem(RESUME_STORAGE_KEY), "not json");
  assert.equal(local.getItem(RESUME_RECOVERY_KEY), "not json");
});

test("after clearResume, a write reports ok even if a recovery copy was made before it", async () => {
  const local = createUnreadableStorage("saved resume");
  const storage = createResumeStorage(local);
  const store = createResumeStore({ storage });
  await store.persist.rehydrate();
  local.readsFail = false;
  store.getState().updateHeader({ fullName: "Ada" });
  mock.timers.tick(500);
  assert.equal(storage.getStatus(), "recovered");

  store.getState().clearResume();
  assert.equal(storage.getStatus(), "ok");
});

test("a failed write is retried by the next flush, with no new edit", () => {
  const local = createFullStorage();
  const storage = createResumeStorage(local);
  const store = createResumeStore({ storage });

  store.getState().updateHeader({ fullName: "Ada" });
  mock.timers.tick(500);
  assert.equal(storage.getStatus(), "unavailable");

  local.full = false;
  storage.flush();

  assert.equal(storage.getStatus(), "ok");
  assert.deepEqual(storedValue(local), {
    state: { resume: store.getState().resume },
    version: 1,
  });
  assert.equal(local.writes, 1);

  storage.flush();
  assert.equal(local.writes, 1, "a written edit was written again");
});

/** A localStorage holding a saved value, whose reads throw until `readsFail` is cleared. */
function createUnreadableStorage(saved: string): Storage & { writes: number; readsFail: boolean } {
  const local = Object.assign(createFakeStorage(), { readsFail: true });
  local.setItem(RESUME_STORAGE_KEY, saved);
  local.writes = 0;
  const getItem = local.getItem;
  local.getItem = (key) => {
    if (local.readsFail) {
      throw new DOMException("Access denied", "SecurityError");
    }
    return getItem(key);
  };
  return local;
}

test("a save after a failed read copies the unread saved resume to recovery before overwriting it", async () => {
  const local = createUnreadableStorage("saved resume");
  const storage = createResumeStorage(local);
  const store = createResumeStore({ storage });
  await store.persist.rehydrate();
  assert.equal(storage.getStatus(), "unavailable");

  local.readsFail = false;
  store.getState().updateHeader({ fullName: "Ada" });
  mock.timers.tick(500);

  assert.equal(local.getItem(RESUME_RECOVERY_KEY), "saved resume");
  assert.deepEqual(storedValue(local), {
    state: { resume: store.getState().resume },
    version: 1,
  });
  assert.equal(storage.getStatus(), "recovered", "the copy of the unread resume was never reported");

  store.getState().updateHeader({ fullName: "Ada Lovelace" });
  assert.equal(storage.getStatus(), "recovered", "an edit not yet written cleared the recovery status");
  mock.timers.tick(500);
  assert.equal(storage.getStatus(), "ok");
});

test("while the saved resume can't be read, autosave does not overwrite it", async () => {
  const local = createUnreadableStorage("saved resume");
  const storage = createResumeStorage(local);
  const store = createResumeStore({ storage });
  await store.persist.rehydrate();

  store.getState().updateHeader({ fullName: "Ada" });
  mock.timers.tick(500);

  assert.equal(local.writes, 0);
  assert.equal(storage.getStatus(), "unavailable");
  assert.equal(store.getState().resume.header.fullName, "Ada");
});

test("a save after a failed read makes no recovery copy when nothing was saved", async () => {
  const local = createUnreadableStorage("saved resume");
  local.removeItem(RESUME_STORAGE_KEY);
  const storage = createResumeStorage(local);
  const store = createResumeStore({ storage });
  await store.persist.rehydrate();

  local.readsFail = false;
  store.getState().updateHeader({ fullName: "Ada" });
  mock.timers.tick(500);

  assert.equal(local.getItem(RESUME_RECOVERY_KEY), null);
  assert.equal(storage.getStatus(), "ok");
});

test("clearResume after a failed read saves the empty resume with no recovery copy", async () => {
  const local = createUnreadableStorage("saved resume");
  const storage = createResumeStorage(local);
  const store = createResumeStore({ storage });
  await store.persist.rehydrate();

  store.getState().clearResume();

  assert.equal(storage.getStatus(), "ok");
  local.readsFail = false;
  assert.equal(local.getItem(RESUME_RECOVERY_KEY), null);
  assert.deepEqual(storedValue(local), {
    state: { resume: createEmptyResume() },
    version: 1,
  });
});

test("saveBackup keeps the resume under the backup key, replacing an earlier one, and clearBackup deletes it", () => {
  const local = createFakeStorage();
  const storage = createResumeStorage(local);
  assert.equal(storage.saveBackup(exampleResume), true);
  assert.equal(storage.saveBackup(createEmptyResume()), true);
  assert.deepEqual(JSON.parse(local.getItem(RESUME_BACKUP_KEY) ?? "null"), createEmptyResume());
  storage.clearBackup();
  assert.equal(local.getItem(RESUME_BACKUP_KEY), null);
});

test("a backup that can't be written returns false without throwing or changing the status", () => {
  const local = createFakeStorage();
  const storage = createResumeStorage(local);
  const denied = () => {
    throw new DOMException("full", "QuotaExceededError");
  };
  local.setItem = denied;
  local.removeItem = denied;
  assert.equal(storage.saveBackup(exampleResume), false);
  assert.doesNotThrow(() => storage.clearBackup());
  assert.equal(storage.getStatus(), "ok");
  const missing = createResumeStorage(undefined);
  assert.equal(missing.saveBackup(exampleResume), false);
  assert.doesNotThrow(() => missing.clearBackup());
});

test("flush returns whether the resume is saved", () => {
  const local = createFakeStorage();
  const storage = createResumeStorage(local);
  assert.equal(storage.flush(), true, "nothing pending counts as saved");
  const setItem = local.setItem;
  local.setItem = () => {
    throw new DOMException("full", "QuotaExceededError");
  };
  storage.setItem(RESUME_STORAGE_KEY, { state: { resume: exampleResume }, version: 1 });
  assert.equal(storage.flush(), false);
  local.setItem = setItem;
  assert.equal(storage.flush(), true);
});

test("hasSavedResume is true only when the last read found a saved resume", async () => {
  const local = createFakeStorage();
  const storage = createResumeStorage(local);
  assert.equal(storage.hasSavedResume(), false);
  storage.getItem(RESUME_STORAGE_KEY);
  assert.equal(storage.hasSavedResume(), false);

  local.setItem(RESUME_STORAGE_KEY, validSaved);
  storage.getItem(RESUME_STORAGE_KEY);
  assert.equal(storage.hasSavedResume(), true);

  storage.removeItem(RESUME_STORAGE_KEY);
  assert.equal(storage.hasSavedResume(), false);
});

test("hasSavedResume is true when the read threw on a storage that exists, false with no storage", async () => {
  const local = createFakeStorage();
  local.getItem = () => {
    throw new DOMException("Access denied", "SecurityError");
  };
  const storage = createResumeStorage(local);
  storage.getItem(RESUME_STORAGE_KEY);
  assert.equal(storage.hasSavedResume(), true);

  const none = createResumeStorage(undefined);
  none.getItem(RESUME_STORAGE_KEY);
  assert.equal(none.hasSavedResume(), false);
});

test("hasSavedResume is true for a saved value that can't be parsed", async () => {
  const local = createFakeStorage();
  local.setItem(RESUME_STORAGE_KEY, "{not json");
  const storage = createResumeStorage(local);
  storage.getItem(RESUME_STORAGE_KEY);
  assert.equal(storage.hasSavedResume(), true);
});
