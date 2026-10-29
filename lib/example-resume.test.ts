import { test } from "node:test";
import assert from "node:assert/strict";
import { exampleResume } from "./example-resume.ts";
import { ResumeSchema } from "./resume-schema.ts";

test("exampleResume passes ResumeSchema unchanged", () => {
  const result = ResumeSchema.safeParse(exampleResume);
  assert.ok(result.success, result.error?.message);
  assert.deepEqual(result.data, exampleResume);
});
