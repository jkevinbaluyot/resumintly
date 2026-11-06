import { test } from "node:test";
import assert from "node:assert/strict";
import { DELETED_NOTICE_KEY, markResumeDeleted, takeResumeDeleted } from "./deleted-notice.ts";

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

test("a marked delete is taken once", () => {
  const session = createFakeStorage();
  markResumeDeleted(session);

  assert.equal(session.getItem(DELETED_NOTICE_KEY) !== null, true);
  assert.equal(takeResumeDeleted(session), true);
  assert.equal(session.getItem(DELETED_NOTICE_KEY), null);
});

test("with nothing marked, take returns false", () => {
  assert.equal(takeResumeDeleted(createFakeStorage()), false);
});

test("when sessionStorage is blocked, mark and take don't throw and take returns false", () => {
  withBlockedSessionStorage(() => {
    assert.doesNotThrow(() => markResumeDeleted());
    assert.equal(takeResumeDeleted(), false);
  });
});

test("with no sessionStorage, mark does nothing and take returns false", () => {
  assert.doesNotThrow(() => markResumeDeleted(null));
  assert.equal(takeResumeDeleted(null), false);
});

test("a sessionStorage whose writes throw makes mark do nothing, without throwing", () => {
  const session = createFakeStorage();
  session.setItem = () => {
    throw new DOMException("Quota exceeded", "QuotaExceededError");
  };

  assert.doesNotThrow(() => markResumeDeleted(session));
  assert.equal(takeResumeDeleted(session), false);
});

test("a sessionStorage whose reads throw makes take return false, without throwing", () => {
  const session = createFakeStorage();
  markResumeDeleted(session);
  session.getItem = denied;

  assert.equal(takeResumeDeleted(session), false);
});

test("a sessionStorage whose removes throw makes take return false, without throwing", () => {
  const session = createFakeStorage();
  markResumeDeleted(session);
  session.removeItem = denied;

  // A flag that can't be cleared would show the notice on every visit, so it isn't reported.
  assert.equal(takeResumeDeleted(session), false);
});
