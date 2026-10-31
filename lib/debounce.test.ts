import { afterEach, beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { debounce } from "./debounce.ts";

function counter() {
  const calls = { count: 0 };
  return { calls, callback: () => void (calls.count += 1) };
}

beforeEach(() => {
  mock.timers.enable({ apis: ["setTimeout"] });
});

afterEach(() => {
  mock.timers.reset();
});

test("a run calls back once the delay passes", () => {
  const { calls, callback } = counter();
  const debounced = debounce(callback, 300);

  debounced.run();
  mock.timers.tick(299);
  assert.equal(calls.count, 0);

  mock.timers.tick(1);
  assert.equal(calls.count, 1);
});

test("runs within the delay call back once, the delay after the last run", () => {
  const { calls, callback } = counter();
  const debounced = debounce(callback, 300);

  debounced.run();
  mock.timers.tick(200);
  debounced.run();
  mock.timers.tick(200);
  debounced.run();
  mock.timers.tick(299);
  assert.equal(calls.count, 0);

  mock.timers.tick(1);
  assert.equal(calls.count, 1);
  mock.timers.tick(1000);
  assert.equal(calls.count, 1);
});

test("a run after the callback has run calls back again", () => {
  const { calls, callback } = counter();
  const debounced = debounce(callback, 300);

  debounced.run();
  mock.timers.tick(300);
  debounced.run();
  mock.timers.tick(300);
  assert.equal(calls.count, 2);
});

test("cancel drops a pending run", () => {
  const { calls, callback } = counter();
  const debounced = debounce(callback, 300);

  debounced.run();
  mock.timers.tick(100);
  debounced.cancel();
  mock.timers.tick(1000);
  assert.equal(calls.count, 0);
});
