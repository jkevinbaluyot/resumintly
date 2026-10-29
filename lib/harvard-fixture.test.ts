import { test } from "node:test";
import assert from "node:assert/strict";
import { exampleResume } from "./example-resume.ts";
import { harvardLongBulletFixture, harvardOnRequestFixture } from "./harvard-fixture.ts";
import { ResumeSchema } from "./resume-schema.ts";

const fixtures = {
  exampleResume,
  harvardOnRequestFixture,
  harvardLongBulletFixture,
};

for (const [name, fixture] of Object.entries(fixtures)) {
  test(`${name} passes ResumeSchema unchanged`, () => {
    assert.deepEqual(ResumeSchema.parse(fixture), fixture);
  });
}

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
  assert.ok(exampleResume.experience.items[0].bullets.some((bullet) => bullet.includes("**38%**")));
});

test("harvardOnRequestFixture only switches references to on request", () => {
  assert.equal(harvardOnRequestFixture.references.mode, "onRequest");
  assert.deepEqual(
    { ...harvardOnRequestFixture, references: exampleResume.references },
    exampleResume,
  );
});

test("harvardLongBulletFixture adds a bullet long enough to wrap", () => {
  const bullets = harvardLongBulletFixture.experience.items[0].bullets;
  assert.ok(bullets.some((bullet) => bullet.length > 150));
});
