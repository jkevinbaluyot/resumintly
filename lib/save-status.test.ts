import { test } from "node:test";
import assert from "node:assert/strict";
import { saveStatus } from "./save-status.ts";

for (const [storageStatus, status] of [
  ["ok", "saved"],
  ["saving", "saving"],
  ["unsaved", "unsaved"],
  ["recovered", "recovered"],
  ["unavailable", "unavailable"],
] as const) {
  test(`saveStatus(${JSON.stringify(storageStatus)}) is ${JSON.stringify(status)}`, () => {
    assert.equal(saveStatus(storageStatus, true), status);
  });

  test(`saveStatus(${JSON.stringify(storageStatus)}) is "pending" before the store hydrates`, () => {
    assert.equal(saveStatus(storageStatus, false), "pending");
  });
}
