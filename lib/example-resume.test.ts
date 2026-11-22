import { test } from "node:test";
import assert from "node:assert/strict";
import { createExampleResume, exampleResume } from "./example-resume.ts";
import { ResumeSchema } from "./resume-schema.ts";

test("exampleResume passes ResumeSchema unchanged", () => {
  const result = ResumeSchema.safeParse(exampleResume);
  assert.ok(result.success, result.error?.message);
  assert.deepEqual(result.data, exampleResume);
});

test("exampleResume holds the design's resume", () => {
  const resume = exampleResume;
  assert.equal(resume.header.fullName, "Alex Rivera");
  assert.equal(resume.settings.accentColor, "#1F3A5F");
  assert.equal(resume.education.items.length, 1);
  assert.equal(resume.experience.items.length, 4);
  assert.equal(resume.skills.items.length, 3);
  assert.equal(resume.references.items.length, 2);
  assert.equal(resume.references.mode, "full");
  assert.equal(resume.experience.items[1].location, "Remote");
});

test("exampleResume stores link URLs without a scheme", () => {
  assert.deepEqual(
    exampleResume.header.links.map((link) => link.url),
    ["linkedin.com/in/alexrivera", "github.com/arivera"],
  );
});

test("exampleResume keeps Markdown markers as typed", () => {
  assert.match(exampleResume.summary.text, /\*mentoring\*/);
  assert.ok(exampleResume.experience.items[0].bullets.some((bullet) => bullet.text.includes("**38%**")));
});

test("createExampleResume returns a copy that changes don't carry back to exampleResume", () => {
  const before = structuredClone(exampleResume);
  const copy = createExampleResume();
  assert.deepEqual(copy, exampleResume);

  copy.header.fullName = "Ada Lovelace";
  copy.experience.items[0].bullets.push({ id: "added", text: "Added bullet." });

  assert.deepEqual(exampleResume, before);
  assert.notEqual(createExampleResume(), createExampleResume());
});
