import { test } from "node:test";
import assert from "node:assert/strict";
import {
  accentColorEditorFixtures,
  ACCENT_PRESETS,
  educationEditorFixture,
  educationEntryFixtures,
  educationName,
  educationRows,
  entryCount,
  entryListFixtures,
  experienceEditorFixture,
  experienceEntryFixtures,
  experienceRows,
  categoryCount,
  skillsEditorFixtures,
  referenceEntryFixtures,
  referenceName,
  referenceRows,
  joinParts,
  referencesEditorFixture,
  referencesEditorOnRequestFixture,
} from "./editor-fixture.ts";
import { exampleResume } from "./example-resume.ts";

test("education rows show the school, then the dates, and are named by school · degree", () => {
  assert.deepEqual(educationRows(exampleResume.education.items), [
    {
      id: "education-up-diliman",
      primary: "University of the Philippines Diliman",
      secondary: "Jun 2014 – Apr 2018",
      name: "University of the Philippines Diliman · B.S. Computer Science",
    },
  ]);
});

test("two degrees at one school get different names", () => {
  const [item] = exampleResume.education.items;
  const names = educationRows([
    { ...item, id: "a", degree: "B.S. Computer Science" },
    { ...item, id: "b", degree: "M.S. Computer Science" },
  ]).map(({ name }) => name);
  assert.notEqual(names[0], names[1]);
});

test("an education entry's name uses whichever of school and degree is set, trimmed", () => {
  assert.equal(educationName({ school: " UP Diliman ", degree: "  " }), "UP Diliman");
  assert.equal(educationName({ school: "", degree: " B.A. " }), "B.A.");
  assert.equal(educationName({ school: " ", degree: "" }), "");
});

test("experience rows show company · title, then the dates, and are named by that text", () => {
  assert.deepEqual(
    experienceRows(exampleResume.experience.items).map(({ primary, secondary, name }) => [primary, secondary, name]),
    [
      ["Northwind Labs · Senior Frontend Engineer", "Mar 2022 – Present", "Northwind Labs · Senior Frontend Engineer"],
      ["Brightline Studio · Software Engineer", "Jun 2019 – Feb 2022", "Brightline Studio · Software Engineer"],
      ["Kalye Digital · Junior Web Developer", "Jul 2018 – May 2019", "Kalye Digital · Junior Web Developer"],
      ["Freelance · Web Developer", "Jan 2017 – Jun 2018", "Freelance · Web Developer"],
    ],
  );
});

test("an experience row with a blank company or title shows and is named by only what is set", () => {
  const [item] = exampleResume.experience.items;
  assert.deepEqual(
    experienceRows([
      { ...item, company: "", title: "Intern" },
      { ...item, company: "Acme", title: " " },
    ]).map(({ primary, name }) => [primary, name]),
    [
      ["Intern", "Intern"],
      ["Acme", "Acme"],
    ],
  );
});

test("education rows trim the school, as experience rows trim theirs", () => {
  const [item] = exampleResume.education.items;
  assert.deepEqual(
    educationRows([
      { ...item, school: "  UP Diliman ", degree: " " },
      { ...item, school: "  ", degree: "" },
    ]).map(({ primary, name }) => [primary, name]),
    [
      ["UP Diliman", "UP Diliman"],
      ["", ""],
    ],
  );
});

test("the count reads as in the design", () => {
  assert.equal(entryCount(0), "0 entries");
  assert.equal(entryCount(1), "1 entry");
  assert.equal(entryCount(4), "4 entries");
});

test("the fixtures cover one row, four rows, a long school name and no rows", () => {
  assert.equal(entryListFixtures.oneRow.length, 1);
  assert.equal(entryListFixtures.fourRows.length, 4);
  assert.ok(entryListFixtures.longName[0].primary.length > 80, "the long-name fixture isn't long");
  assert.deepEqual(entryListFixtures.empty, []);
});

test("the cards' fixtures are the design's: shown, every row collapsed", () => {
  assert.deepEqual(educationEditorFixture, { visible: true, rows: entryListFixtures.oneRow });
  assert.deepEqual(experienceEditorFixture, { visible: true, rows: entryListFixtures.fourRows });
});

test("the expanded entry's fixtures cover three bullets, one empty bullet and a bullet with bold markers", () => {
  const { threeBullets, emptyBullet, boldBullet } = experienceEntryFixtures;
  assert.deepEqual(threeBullets, exampleResume.experience.items[0]);
  assert.equal(threeBullets.bullets.length, 3);
  assert.deepEqual(emptyBullet.bullets.map(({ text }) => text), [""]);
  assert.deepEqual(
    boldBullet.bullets.map(({ text }) => text),
    ["Cut dashboard load time by **38%** through code-splitting and image optimisation"],
  );
  for (const item of [emptyBullet, boldBullet]) {
    assert.deepEqual({ ...item, bullets: [] }, { ...threeBullets, bullets: [] }, "a variant changes more than its bullets");
  }
});

test("the category count reads as in the design", () => {
  assert.equal(categoryCount(0), "0 categories");
  assert.equal(categoryCount(1), "1 category");
  assert.equal(categoryCount(3), "3 categories");
});

test("the Skills fixtures cover the design's three categories, a category with no skills and many chips", () => {
  const { design, emptyCategory, manyChips } = skillsEditorFixtures;
  assert.deepEqual(
    design.items.map(({ label, items }) => [label, items.map(({ text }) => text)]),
    [
      ["Languages", ["TypeScript", "JavaScript", "Python", "SQL"]],
      ["Frameworks", ["React", "Next.js", "Node.js", "Tailwind CSS"]],
      ["Tools", ["Git", "Docker", "Figma", "Netlify", "AWS"]],
    ],
  );
  assert.equal(design.visible, true);
  assert.deepEqual(emptyCategory.items.slice(0, 3), design.items);
  assert.deepEqual(emptyCategory.items.at(-1)?.items, []);
  assert.equal(manyChips.items.length, 1);
  assert.ok(manyChips.items[0].items.length > 10, "the many-chips fixture has too few chips to wrap");
});

test("the expanded education entry's fixtures cover the design's entry and an empty one", () => {
  const { design, empty } = educationEntryFixtures;
  assert.deepEqual(design, {
    id: "education-up-diliman",
    school: "University of the Philippines Diliman",
    location: "Quezon City, Philippines",
    degree: "B.S. Computer Science",
    dates: "Jun 2014 – Apr 2018",
  });
  assert.ok(empty.id, "the empty entry has no id");
  assert.deepEqual({ ...empty, id: "" }, { id: "", school: "", degree: "", location: "", dates: "" });
});

test("reference rows show name · company, then the role, and are named by that text", () => {
  assert.deepEqual(referenceRows(exampleResume.references.items), [
    {
      id: "reference-maria",
      primary: "Maria Santos · Northwind Labs",
      secondary: "Engineering Manager",
      name: "Maria Santos · Northwind Labs",
    },
    { id: "reference-david", primary: "David Chen · Brightline Studio", secondary: "CTO", name: "David Chen · Brightline Studio" },
  ]);
});

test("a reference row's role is trimmed", () => {
  const [item] = exampleResume.references.items;
  assert.deepEqual(
    referenceRows([{ ...item, title: "  CTO " }, { ...item, title: "  " }]).map(({ secondary }) => secondary),
    ["CTO", ""],
  );
});

test("joinParts joins the set parts, trimmed, with \" · \", and is blank when none is set", () => {
  assert.equal(joinParts(" Acme ", "", " CTO"), "Acme · CTO");
  assert.equal(joinParts(" ", "Acme"), "Acme");
  assert.equal(joinParts(" ", ""), "");
});

test("a reference row with a blank name or company shows and is named by only what is set, trimmed", () => {
  const [item] = exampleResume.references.items;
  assert.deepEqual(
    referenceRows([
      { ...item, name: " ", company: " Acme " },
      { ...item, name: "  Ana Cruz", company: "" },
    ]).map(({ primary, name }) => [primary, name]),
    [
      ["Acme", "Acme"],
      ["Ana Cruz", "Ana Cruz"],
    ],
  );
});

test("a reference's name uses whichever of name and company is set, trimmed, as its row does", () => {
  assert.equal(referenceName({ name: " Maria Santos ", company: " Northwind Labs" }), "Maria Santos · Northwind Labs");
  assert.equal(referenceName({ name: " ", company: " Acme " }), "Acme");
  assert.equal(referenceName({ name: "", company: " " }), "");
  const [item] = exampleResume.references.items;
  assert.equal(referenceRows([item])[0].name, referenceName(item));
});

test("the expanded reference's fixtures cover the design's Maria Santos and an empty one", () => {
  const { design, empty } = referenceEntryFixtures;
  assert.deepEqual(design, {
    id: "reference-maria",
    name: "Maria Santos",
    title: "Engineering Manager",
    company: "Northwind Labs",
    email: "maria.santos@northwind.io",
    phone: "+63 917 555 0142",
  });
  assert.ok(design !== exampleResume.references.items[0], "the fixture shares its object with the example resume");
  assert.ok(empty.id, "the empty entry has no id");
  assert.deepEqual({ ...empty, id: "" }, { id: "", name: "", title: "", company: "", email: "", phone: "" });
});

test("the References card's fixtures are the design's two rows, in full mode and on request", () => {
  const rows = referenceRows(exampleResume.references.items);
  assert.deepEqual(referencesEditorFixture, { visible: true, mode: "full", rows });
  assert.deepEqual(referencesEditorOnRequestFixture, { visible: true, mode: "onRequest", rows });
});

test("the accent presets are the ticket's five colours, in the design's order", () => {
  assert.deepEqual(ACCENT_PRESETS, [
    { name: "Black", hex: "#000000" },
    { name: "Navy", hex: "#1F3A5F" },
    { name: "Burgundy", hex: "#800020" },
    { name: "Forest", hex: "#1E5631" },
    { name: "Slate", hex: "#475569" },
  ]);
});

test("the accent colour card's fixtures have Navy selected, and a colour no preset has", () => {
  const { navy, custom } = accentColorEditorFixtures;
  assert.deepEqual(navy, { presets: ACCENT_PRESETS, selected: "#1F3A5F", hexText: "#1F3A5F" });
  assert.equal(navy.selected, exampleResume.settings.accentColor);
  assert.ok(custom.presets === ACCENT_PRESETS, "the custom fixture has its own presets");
  assert.match(custom.selected, /^#[0-9A-F]{6}$/);
  assert.equal(custom.hexText, custom.selected);
  assert.ok(!ACCENT_PRESETS.some((preset) => preset.hex === custom.selected), "the custom colour is a preset");
});
