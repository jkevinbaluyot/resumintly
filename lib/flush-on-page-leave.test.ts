import { test } from "node:test";
import assert from "node:assert/strict";
import { flushOnPageLeave } from "./flush-on-page-leave.ts";

function createTargets() {
  return {
    window: new EventTarget(),
    document: Object.assign(new EventTarget(), {
      visibilityState: "visible" as DocumentVisibilityState,
    }),
  };
}

function counter() {
  const calls = { count: 0 };
  return { calls, flush: () => void (calls.count += 1) };
}

test("pagehide flushes", () => {
  const targets = createTargets();
  const { calls, flush } = counter();
  flushOnPageLeave(flush, targets);

  targets.window.dispatchEvent(new Event("pagehide"));
  assert.equal(calls.count, 1);
});

test("the page becoming hidden flushes", () => {
  const targets = createTargets();
  const { calls, flush } = counter();
  flushOnPageLeave(flush, targets);

  targets.document.visibilityState = "hidden";
  targets.document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(calls.count, 1);
});

test("the page becoming visible does not flush", () => {
  const targets = createTargets();
  const { calls, flush } = counter();
  flushOnPageLeave(flush, targets);

  targets.document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(calls.count, 0);
});

test("stopping flushes, so leaving the page by client-side navigation saves a pending edit", () => {
  const targets = createTargets();
  const { calls, flush } = counter();
  const stop = flushOnPageLeave(flush, targets);

  stop();
  assert.equal(calls.count, 1);
});

test("after stopping, page events no longer flush", () => {
  const targets = createTargets();
  const { calls, flush } = counter();
  const stop = flushOnPageLeave(flush, targets);

  stop();
  calls.count = 0;
  targets.window.dispatchEvent(new Event("pagehide"));
  targets.document.visibilityState = "hidden";
  targets.document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(calls.count, 0);
});
