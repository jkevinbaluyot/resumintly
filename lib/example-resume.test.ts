import { test } from "node:test";
import assert from "node:assert/strict";
import { createExampleResume, exampleResume } from "./example-resume.ts";
import { ResumeSchema } from "./resume-schema.ts";

test("exampleResume passes ResumeSchema unchanged", () => {
  const result = ResumeSchema.safeParse(exampleResume);
  assert.ok(result.success, result.error?.message);
  assert.deepEqual(result.data, exampleResume);
});

test("createExampleResume returns a copy that changes don't carry back to exampleResume", () => {
  const before = structuredClone(exampleResume);
  const copy = createExampleResume();
  assert.deepEqual(copy, exampleResume);

  copy.header.fullName = "Ada Lovelace";
  copy.experience.items[0].bullets.push("Added bullet.");

  assert.deepEqual(exampleResume, before);
  assert.notEqual(createExampleResume(), createExampleResume());
});
