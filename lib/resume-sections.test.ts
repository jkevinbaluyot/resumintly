import { test } from "node:test";
import assert from "node:assert/strict";
import { exampleResume } from "./example-resume.ts";
import { harvardOnRequestFixture } from "./harvard-fixture.ts";
import { createEmptyResume, type Resume, type SectionKey } from "./resume-schema.ts";
import {
  bodySections,
  isText,
  showReferences,
  visibleEducation,
  visibleExperience,
  visibleReferences,
  visibleSkills,
} from "./resume-sections.ts";

// Bullets with ids from their position, as `bullet-1`, `bullet-2`.
const bulletsOf = (...texts: string[]) => texts.map((text, index) => ({ id: `bullet-${index + 1}`, text }));
// Skills with ids from their position, as `skill-1`, `skill-2`.
const skillsOf = (...texts: string[]) => texts.map((text, index) => ({ id: `skill-${index + 1}`, text }));

const [education] = exampleResume.education.items;
const [experience] = exampleResume.experience.items;
const [skills] = exampleResume.skills.items;
const [reference] = exampleResume.references.items;

test("isText is true only for a value with non-whitespace text", () => {
  assert.equal(isText("Git"), true);
  assert.equal(isText("  Git "), true);
  assert.equal(isText(""), false);
  assert.equal(isText(" \t\n"), false);
});

test("bodySections keeps every visible section with content", () => {
  assert.deepEqual(bodySections(exampleResume), ["summary", "education", "experience", "skills"]);
});

test("bodySections follows settings.sectionOrder", () => {
  const sectionOrder = ["skills", "experience", "education", "summary"] satisfies SectionKey[];
  const resume = { ...exampleResume, settings: { ...exampleResume.settings, sectionOrder } };
  assert.deepEqual(bodySections(resume), sectionOrder);
});

test("bodySections follows the default order of a new resume", () => {
  const resume = { ...exampleResume, settings: createEmptyResume().settings };
  assert.deepEqual(bodySections(resume), ["summary", "education", "experience", "skills"]);
});

test("bodySections keeps the order of the rest when a section is hidden", () => {
  const sectionOrder = ["skills", "experience", "education", "summary"] satisfies SectionKey[];
  const resume = {
    ...exampleResume,
    settings: { ...exampleResume.settings, sectionOrder },
    experience: { ...exampleResume.experience, visible: false },
  };
  assert.deepEqual(bodySections(resume), ["skills", "education", "summary"]);
});

test("bodySections leaves out every section of the empty resume", () => {
  assert.deepEqual(bodySections(createEmptyResume()), []);
});

for (const key of ["summary", "education", "experience", "skills"] as const) {
  test(`bodySections leaves out ${key} when it is not visible`, () => {
    const resume = { ...exampleResume, [key]: { ...exampleResume[key], visible: false } };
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
        items: [{ ...experience, company: "", title: " ", location: "", dates: "", bullets: bulletsOf("", "  ") }],
      },
    },
  ],
  ["no skill groups", { skills: { visible: true, items: [] } }],
  ["only blank skill groups", { skills: { visible: true, items: [{ ...skills, label: "  ", items: skillsOf("", " ") }] } }],
  ["a skill group with only a label", { skills: { visible: true, items: [{ ...skills, items: skillsOf("", " ") }] } }],
] satisfies [string, Partial<Resume>][]) {
  test(`bodySections leaves out a section with ${name}`, () => {
    const resume = { ...exampleResume, ...change };
    const [key] = Object.keys(change);
    assert.ok(!bodySections(resume).includes(key as never), `${key} still shows`);
    assert.equal(bodySections(resume).length, 3, "another section was left out");
  });
}

for (const [name, change] of [
  ["an education entry with only dates", { education: { visible: true, items: [{ ...education, school: "", location: "", degree: "" }] } }],
  [
    "an experience entry with only a bullet",
    { experience: { visible: true, items: [{ ...experience, company: "", title: "", location: "", dates: "", bullets: bulletsOf("Shipped") }] } },
  ],
  ["a skill group with only a skill", { skills: { visible: true, items: [{ ...skills, label: "", items: skillsOf("", "Git") }] } }],
] satisfies [string, Partial<Resume>][]) {
  test(`bodySections keeps a section with ${name}`, () => {
    const resume = { ...exampleResume, ...change };
    const [key] = Object.keys(change);
    assert.ok(bodySections(resume).includes(key as never), `${key} is left out`);
  });
}

test("showReferences is true for visible references with entries", () => {
  assert.equal(showReferences(exampleResume), true);
});

test("showReferences is false when references are not visible, in either mode", () => {
  for (const resume of [exampleResume, harvardOnRequestFixture]) {
    assert.equal(showReferences({ ...resume, references: { ...resume.references, visible: false } }), false);
  }
});

test("showReferences is false in full mode with no entries or only blank ones", () => {
  for (const items of [[], [{ ...reference, name: " ", title: "", company: "", email: "  ", phone: "" }]]) {
    assert.equal(showReferences({ ...exampleResume, references: { ...exampleResume.references, items } }), false);
  }
});

test("showReferences is true in full mode with one non-blank field", () => {
  const items = [{ ...reference, name: "", title: "", company: "", email: "", phone: "+1 555" }];
  assert.equal(showReferences({ ...exampleResume, references: { ...exampleResume.references, items } }), true);
});

test("showReferences is true on request even with no entries", () => {
  assert.equal(
    showReferences({ ...harvardOnRequestFixture, references: { ...harvardOnRequestFixture.references, items: [] } }),
    true,
  );
});

test("visibleEducation drops blank entries and keeps the rest in order", () => {
  const blank = { ...education, id: "blank", school: " ", location: "", degree: "\t", dates: "" };
  const datesOnly = { ...education, id: "dates", school: "", location: "", degree: "", dates: "2020" };
  assert.deepEqual(visibleEducation([education, blank, datesOnly]), [education, datesOnly]);
});

test("visibleEducation counts a field it does not name", () => {
  // A field added to the schema later must count without a change here.
  const withExtra = { ...education, school: "", location: "", degree: "", dates: "", gpa: "3.9" };
  assert.deepEqual(visibleEducation([withExtra]), [withExtra]);
});

test("visibleExperience drops blank bullets, then entries with nothing left", () => {
  const blank = { ...experience, id: "blank", company: "", title: " ", location: "", dates: "", bullets: bulletsOf("", "  ") };
  const acme = { ...experience, id: "acme", company: "Acme", bullets: bulletsOf("", "Shipped", "  ") };
  assert.deepEqual(visibleExperience([blank, acme]), [{ ...acme, bullets: [acme.bullets[1]] }]);
});

test("visibleSkills drops blank skills, then groups with no skill left", () => {
  const labelOnly = { ...skills, id: "label", label: "Languages", items: skillsOf("", " ") };
  const blank = { ...skills, id: "blank", label: " ", items: [] };
  const tools = { ...skills, id: "tools", label: "Tools", items: skillsOf("Git", " ", "Docker") };
  assert.deepEqual(visibleSkills([labelOnly, blank, tools]), [{ ...tools, items: [tools.items[0], tools.items[2]] }]);
});

test("visibleReferences drops blank references and keeps one with any field", () => {
  const blank = { ...reference, id: "blank", name: " ", title: "", company: "", email: "  ", phone: "" };
  const phoneOnly = { ...reference, id: "phone", name: "", title: "", company: "", email: "", phone: "+1 555" };
  assert.deepEqual(visibleReferences([reference, blank, phoneOnly]), [reference, phoneOnly]);
});
