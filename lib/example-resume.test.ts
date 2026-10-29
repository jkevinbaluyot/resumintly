import { test } from "node:test";
import assert from "node:assert/strict";
import { exampleResume } from "./example-resume.ts";
import { harvardResumeFixture } from "./harvard-fixture.ts";
import { ResumeSchema } from "./resume-schema.ts";

test("exampleResume passes ResumeSchema unchanged", () => {
  const result = ResumeSchema.safeParse(exampleResume);
  assert.ok(result.success, result.error?.message);
  assert.deepEqual(result.data, exampleResume);
});

test("exampleResume is the Alex Rivera fixture", () => {
  assert.equal(exampleResume, harvardResumeFixture);
  assert.equal(exampleResume.header.fullName, "Alex Rivera");
});
