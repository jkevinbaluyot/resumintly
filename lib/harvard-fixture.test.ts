import { test } from "node:test";
import assert from "node:assert/strict";
import { exampleResume } from "./example-resume.ts";
import { harvardLongBulletFixture, harvardOnRequestFixture } from "./harvard-fixture.ts";
import { ResumeSchema } from "./resume-schema.ts";

const fixtures = {
  harvardOnRequestFixture,
  harvardLongBulletFixture,
};

for (const [name, fixture] of Object.entries(fixtures)) {
  test(`${name} passes ResumeSchema unchanged`, () => {
    assert.deepEqual(ResumeSchema.parse(fixture), fixture);
  });
}

test("harvardOnRequestFixture only switches references to on request", () => {
  assert.equal(harvardOnRequestFixture.references.mode, "onRequest");
  assert.deepEqual(
    { ...harvardOnRequestFixture, references: exampleResume.references },
    exampleResume,
  );
});

test("harvardLongBulletFixture adds a bullet long enough to wrap", () => {
  const bullets = harvardLongBulletFixture.experience.items[0].bullets;
  assert.ok(bullets.some((bullet) => bullet.text.length > 150));
});
