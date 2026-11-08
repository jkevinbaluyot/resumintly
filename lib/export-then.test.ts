import { test } from "node:test";
import assert from "node:assert/strict";
import { createExampleResume } from "./example-resume.ts";
import { downloadValidResume, exportThen } from "./export-then.ts";
import { ResumeSchema, type Resume } from "./resume-schema.ts";

test("exports, then deletes, and says the export worked", () => {
  const steps: string[] = [];
  const exported = exportThen(
    () => void steps.push("export"),
    () => void steps.push("delete"),
  );
  assert.deepEqual(steps, ["export", "delete"]);
  assert.equal(exported, true);
});

test("an export that throws skips the delete and says the export failed", () => {
  const steps: string[] = [];
  const exported = exportThen(
    () => {
      throw new Error("export failed");
    },
    () => void steps.push("delete"),
  );
  assert.deepEqual(steps, []);
  assert.equal(exported, false);
});

test("a delete that throws passes its error on, as the export has already started", () => {
  const failure = new Error("delete failed");
  assert.throws(
    () =>
      exportThen(
        () => {},
        () => {
          throw failure;
        },
      ),
    (error) => error === failure,
  );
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
