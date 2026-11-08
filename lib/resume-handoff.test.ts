import { test } from "node:test";
import assert from "node:assert/strict";
import { RESUME_IMPORT_KEY, stashImport, takeImport } from "./resume-handoff.ts";
import { createEmptyResume } from "./resume-schema.ts";

/** Map-backed stand-in for the browser's sessionStorage. */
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

/** Runs `body` with a globalThis.sessionStorage whose getter throws, as when storage is blocked. */
function withBlockedSessionStorage(body: () => void) {
  const original = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, get: denied });
  try {
    body();
  } finally {
    if (original) {
      Object.defineProperty(globalThis, "sessionStorage", original);
    } else {
      Reflect.deleteProperty(globalThis, "sessionStorage");
    }
}
  }

const resume = { ...createEmptyResume(), header: { ...createEmptyResume().header, fullName: "Ada Lovelace" } };

test("a stashed resume is taken once", () => {
  const session = createFakeStorage();
  assert.equal(stashImport(resume, session), true);

  assert.deepEqual(takeImport(session), resume);
  assert.equal(session.getItem(RESUME_IMPORT_KEY), null);
  assert.equal(takeImport(session), null);
});

test("when sessionStorage is blocked, stash returns false and take returns null", () => {
  withBlockedSessionStorage(() => {
    assert.equal(stashImport(resume), false);
    assert.equal(takeImport(), null);
  });
});

test("with no sessionStorage, stash returns false and take returns null", () => {
  assert.equal(stashImport(resume, null), false);
  assert.equal(takeImport(null), null);
});

test("a sessionStorage whose writes throw makes stash return false", () => {
  const session = createFakeStorage();
  session.setItem = denied;

  assert.equal(stashImport(resume, session), false);
});

test("a sessionStorage whose removes throw makes take return null", () => {
  const session = createFakeStorage();
  stashImport(resume, session);
  session.removeItem = denied;

  assert.equal(takeImport(session), null);
});

test("a garbled or invalid stashed value is dropped and cleared", () => {
  for (const value of ["{not json", JSON.stringify({ header: 1 })]) {
    const session = createFakeStorage();
    session.setItem(RESUME_IMPORT_KEY, value);

    assert.equal(takeImport(session), null);
    assert.equal(session.getItem(RESUME_IMPORT_KEY), null);
  }
});
