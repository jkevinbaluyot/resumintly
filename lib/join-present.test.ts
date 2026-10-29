import { test } from "node:test";
import assert from "node:assert/strict";
import { joinPresent } from "./join-present.ts";

for (const [values, joined] of [
  [["ada@example.com", "555-0100", "London"], "ada@example.com · 555-0100 · London"],
  [["ada@example.com", "", "London"], "ada@example.com · London"],
  [["ada@example.com", "   ", "London"], "ada@example.com · London"],
  [[" ada@example.com ", "555-0100", " London "], "ada@example.com · 555-0100 · London"],
  [["", "555-0100", "London"], "555-0100 · London"],
  [["ada@example.com", "555-0100", ""], "ada@example.com · 555-0100"],
  [["", " ", ""], ""],
  [[], ""],
] as const) {
  test(`joinPresent(${JSON.stringify(values)}) is ${JSON.stringify(joined)}`, () => {
    assert.equal(joinPresent(values), joined);
  });
}

test("joinPresent takes a custom separator", () => {
  assert.equal(joinPresent(["a", " ", "b"], " | "), "a | b");
});
