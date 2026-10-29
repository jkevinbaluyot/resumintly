import { test } from "node:test";
import assert from "node:assert/strict";
import { harvardOnRequestFixture, harvardResumeFixture } from "./harvard-fixture.ts";
import { createEmptyResume, type Resume, type SectionKey } from "./resume-schema.ts";
import { bodySections, showReferences } from "./resume-sections.ts";

const [education] = harvardResumeFixture.education.items;
const [experience] = harvardResumeFixture.experience.items;
const [skills] = harvardResumeFixture.skills.items;
const [reference] = harvardResumeFixture.references.items;

test("bodySections keeps every visible section with content", () => {
  assert.deepEqual(bodySections(harvardResumeFixture), ["summary", "education", "experience", "skills"]);
});

test("bodySections follows settings.sectionOrder", () => {
  const sectionOrder = ["skills", "experience", "education", "summary"] satisfies SectionKey[];
  const resume = { ...harvardResumeFixture, settings: { ...harvardResumeFixture.settings, sectionOrder } };
  assert.deepEqual(bodySections(resume), sectionOrder);
});

test("bodySections follows the default order of a new resume", () => {
  const resume = { ...harvardResumeFixture, settings: createEmptyResume().settings };
  assert.deepEqual(bodySections(resume), ["summary", "education", "experience", "skills"]);
});

test("bodySections keeps the order of the rest when a section is hidden", () => {
  const sectionOrder = ["skills", "experience", "education", "summary"] satisfies SectionKey[];
  const resume = {
    ...harvardResumeFixture,
    settings: { ...harvardResumeFixture.settings, sectionOrder },
    experience: { ...harvardResumeFixture.experience, visible: false },
  };
  assert.deepEqual(bodySections(resume), ["skills", "education", "summary"]);
});

test("bodySections leaves out every section of the empty resume", () => {
  assert.deepEqual(bodySections(createEmptyResume()), []);
});

for (const key of ["summary", "education", "experience", "skills"] as const) {
  test(`bodySections leaves out ${key} when it is not visible`, () => {
    const resume = { ...harvardResumeFixture, [key]: { ...harvardResumeFixture[key], visible: false } };
    assert.ok(!bodySections(resume).includes(key));
  });
}

for (const [name, change] of [
  ["a blank summary", { summary: { visible: true, text: "" } }],
  ["a whitespace-only summary", { summary: { visible: true, text: " \n\t " } }],
  ["no education entries", { education: { visible: true, items: [] } }],
  [
    "only blank education entries",
    { education: { visible: true, items: [{ ...education, school: " ", location: "", degree: "  ", dates: "" }] } },
  ],
  ["no experience entries", { experience: { visible: true, items: [] } }],
  [
    "only blank experience entries",
    {
      experience: {
        visible: true,
        items: [{ ...experience, company: "", title: " ", location: "", dates: "", bullets: ["", "  "] }],
      },
    },
  ],
  ["no skill groups", { skills: { visible: true, items: [] } }],
  ["only blank skill groups", { skills: { visible: true, items: [{ ...skills, label: "  ", items: ["", " "] }] } }],
] satisfies [string, Partial<Resume>][]) {
  test(`bodySections leaves out a section with ${name}`, () => {
    const resume = { ...harvardResumeFixture, ...change };
    const [key] = Object.keys(change);
    assert.ok(!bodySections(resume).includes(key as never), `${key} still shows`);
    assert.equal(bodySections(resume).length, 3, "another section was left out");
  });
}

for (const [name, change] of [
  ["an education entry with only dates", { education: { visible: true, items: [{ ...education, school: "", location: "", degree: "" }] } }],
  [
    "an experience entry with only a bullet",
    { experience: { visible: true, items: [{ ...experience, company: "", title: "", location: "", dates: "", bullets: ["Shipped"] }] } },
  ],
  ["a skill group with only a label", { skills: { visible: true, items: [{ ...skills, items: [] }] } }],
  ["a skill group with only a skill", { skills: { visible: true, items: [{ ...skills, label: "", items: ["", "Git"] }] } }],
] satisfies [string, Partial<Resume>][]) {
  test(`bodySections keeps a section with ${name}`, () => {
    const resume = { ...harvardResumeFixture, ...change };
    const [key] = Object.keys(change);
    assert.ok(bodySections(resume).includes(key as never), `${key} is left out`);
  });
}

test("showReferences is true for visible references with entries", () => {
  assert.equal(showReferences(harvardResumeFixture), true);
});

test("showReferences is false when references are not visible, in either mode", () => {
  for (const resume of [harvardResumeFixture, harvardOnRequestFixture]) {
    assert.equal(showReferences({ ...resume, references: { ...resume.references, visible: false } }), false);
  }
});

test("showReferences is false in full mode with no entries or only blank ones", () => {
  for (const items of [[], [{ ...reference, name: " ", title: "", company: "", email: "  ", phone: "" }]]) {
    assert.equal(showReferences({ ...harvardResumeFixture, references: { ...harvardResumeFixture.references, items } }), false);
  }
});

test("showReferences is true in full mode with one non-blank field", () => {
  const items = [{ ...reference, name: "", title: "", company: "", email: "", phone: "+1 555" }];
  assert.equal(showReferences({ ...harvardResumeFixture, references: { ...harvardResumeFixture.references, items } }), true);
});

test("showReferences is true on request even with no entries", () => {
  assert.equal(
    showReferences({ ...harvardOnRequestFixture, references: { ...harvardOnRequestFixture.references, items: [] } }),
    true,
  );
});
