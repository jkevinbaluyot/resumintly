import { test } from "node:test";
import assert from "node:assert/strict";
import { exportThenDelete } from "./export-then-delete.ts";

test("exports, then deletes", () => {
  const steps: string[] = [];
  exportThenDelete(
    () => void steps.push("export"),
    () => void steps.push("delete"),
  );
  assert.deepEqual(steps, ["export", "delete"]);
});

test("an export that throws skips the delete and passes the error on", () => {
  const steps: string[] = [];
  const failure = new Error("export failed");
  assert.throws(
    () =>
      exportThenDelete(
        () => {
          throw failure;
        },
        () => void steps.push("delete"),
      ),
    (error) => error === failure,
  );
  assert.deepEqual(steps, []);
});
