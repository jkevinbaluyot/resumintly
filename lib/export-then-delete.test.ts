import { test } from "node:test";
import assert from "node:assert/strict";
import { createExampleResume } from "./example-resume.ts";
import { downloadValidResume, exportThenDelete } from "./export-then-delete.ts";
import { ResumeSchema, type Resume } from "./resume-schema.ts";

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

test("downloadValidResume downloads a resume that passes the schema", () => {
  const downloaded: Resume[] = [];
  const resume = createExampleResume();
  downloadValidResume(resume, (valid) => void downloaded.push(valid));
  assert.equal(downloaded.length, 1);
  assert.deepEqual(downloaded[0], resume);
  assert.ok(ResumeSchema.safeParse(downloaded[0]).success, "the downloaded resume doesn't pass the schema");
});

test("downloadValidResume throws on a resume that fails the schema, and downloads nothing", () => {
  const downloaded: Resume[] = [];
  const resume = createExampleResume();
  resume.settings.accentColor = "red";
  assert.throws(() => downloadValidResume(resume, (valid) => void downloaded.push(valid)), Error);
  assert.deepEqual(downloaded, []);
});
