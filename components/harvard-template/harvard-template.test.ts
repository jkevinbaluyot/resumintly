import { after, test } from "node:test";
import assert from "node:assert/strict";
import { harvardResumeFixture } from "../../lib/harvard-fixture.ts";
import type { SectionKey } from "../../lib/resume-schema.ts";
import { closeDom, renderTemplate, templateSources, textOf } from "./harvard-test-dom.ts";

after(closeDom);

test("HarvardTemplate takes its accent from resume.settings.accentColor", async () => {
  for (const accentColor of ["#1F3A5F", "#7A1F2B"]) {
    const resume = { ...harvardResumeFixture, settings: { ...harvardResumeFixture.settings, accentColor } };
    const { container, unmount } = await renderTemplate(resume);
    const root = container.firstElementChild;
    assert.ok(root instanceof window.HTMLElement, "the template rendered nothing");
    assert.equal(root.style.getPropertyValue("--resume-accent"), accentColor);
    assert.match(root.className, /\[print-color-adjust:exact\]/, "the resume root doesn't print its colours");
    await unmount();
  }
});

test("the Harvard template is presentational: no store, client code or hooks", () => {
  assert.ok(Object.keys(templateSources).length > 0, "no template components found");
  for (const [file, source] of Object.entries(templateSources)) {
    assert.doesNotMatch(source, /resume-store|zustand/, `${file} imports the store`);
    assert.doesNotMatch(source, /^["']use client["']/m, `${file} is a client component`);
    assert.doesNotMatch(source, /\buse[A-Z]\w*\(/, `${file} calls a hook`);
    assert.doesNotMatch(source, /\b(window|localStorage|document)\./, `${file} reads browser globals`);
  }
});

// The test loader resolves every @/lib import, so only these pure helpers may be imported.
const allowedLibImports = ["@/lib/header-links", "@/lib/join-present", "@/lib/resume-schema", "@/lib/resume-sections"];

test("the Harvard template imports only pure lib helpers", () => {
  for (const [file, source] of Object.entries(templateSources)) {
    for (const [, specifier] of source.matchAll(/from "(@\/lib\/[^"]+)"/g)) {
      assert.ok(allowedLibImports.includes(specifier), `${file} imports ${specifier}`);
    }
  }
});

// The rendered <section> whose heading is `title`.
const sectionOf = (container: HTMLElement, title: string) => {
  const section = [...container.querySelectorAll("section")].find(
    (element) => textOf(element.querySelector("h2")) === title,
  );
  assert.ok(section, `no ${title} section`);
  return section;
};

// The entries of a section: the blocks after its heading.
const entriesOf = (section: Element) => [...section.children].filter((element) => element.tagName !== "H2");

test("the name shows in the accent colour and display font, as typed", async () => {
  const { container, unmount } = await renderTemplate(harvardResumeFixture);
  const name = container.querySelector("header h1");
  assert.ok(name, "the header has no <h1>");
  assert.equal(textOf(name), "Alex Rivera");
  for (const utility of ["font-display", "text-resume-accent"]) {
    assert.match(name.className, new RegExp(`\\b${utility}\\b`), `the name has no ${utility}`);
  }
  assert.doesNotMatch(name.className, /\buppercase\b/, "the name should not be uppercase");
  await unmount();
});

test("the header shows the contact line, then the links line", async () => {
  const { container, unmount } = await renderTemplate(harvardResumeFixture);
  assert.deepEqual([...container.querySelectorAll("header p")].map(textOf), [
    "alex.rivera@email.com · +63 912 345 6789 · Manila, Philippines",
    "linkedin.com/in/alexrivera · github.com/arivera",
  ]);
  const links = container.querySelectorAll("header a");
  assert.equal(links.length, harvardResumeFixture.header.links.length, "the links are not anchors");
  for (const link of links) {
    assert.match(link.className, /\bunderline\b/, `${textOf(link)} is not underlined`);
  }
  await unmount();
});

test("the summary shows as typed", async () => {
  const { container, unmount } = await renderTemplate(harvardResumeFixture);
  assert.deepEqual(entriesOf(sectionOf(container, "Summary")).map(textOf), [harvardResumeFixture.summary.text]);
  await unmount();
});

test("education and experience entries show bold heading, right-aligned location and italic subheading and dates", async () => {
  const { container, unmount } = await renderTemplate(harvardResumeFixture);
  const expected = {
    Education: harvardResumeFixture.education.items.map((item) => [item.school, item.location, item.degree, item.dates]),
    Experience: harvardResumeFixture.experience.items.map((item) => [item.company, item.location, item.title, item.dates]),
  };
  for (const [title, rows] of Object.entries(expected)) {
    const entries = entriesOf(sectionOf(container, title));
    assert.equal(entries.length, rows.length, `${title} has the wrong number of entries`);
    entries.forEach((entry, index) => {
      const [heading, location, subheading, dates] = entry.querySelectorAll("p");
      assert.deepEqual([heading, location, subheading, dates].map(textOf), rows[index]);
      assert.match(heading.className, /\bfont-bold\b/, `${textOf(heading)} is not bold`);
      assert.match(location.className, /\btext-right\b/, `${textOf(location)} is not right-aligned`);
      assert.match(subheading.className, /\bitalic\b/, `${textOf(subheading)} is not italic`);
      assert.match(dates.className, /\bitalic\b/, `${textOf(dates)} is not italic`);
      assert.match(dates.className, /\btext-right\b/, `${textOf(dates)} is not right-aligned`);
    });
  }
  await unmount();
});

test("experience bullets show as typed in a disc list", async () => {
  const { container, unmount } = await renderTemplate(harvardResumeFixture);
  const entries = entriesOf(sectionOf(container, "Experience"));
  entries.forEach((entry, index) => {
    const { company, bullets } = harvardResumeFixture.experience.items[index];
    const list = entry.querySelector("ul");
    assert.ok(list, `${company} has no bullet list`);
    assert.match(list.className, /\blist-disc\b/, `${company} bullets have no disc markers`);
    assert.deepEqual([...list.querySelectorAll("li")].map(textOf), bullets);
  });
  await unmount();
});

test("skills show a bold label and comma-separated items", async () => {
  const { container, unmount } = await renderTemplate(harvardResumeFixture);
  const lines = entriesOf(sectionOf(container, "Skills"));
  assert.deepEqual(lines.map(textOf), [
    "Languages: TypeScript, JavaScript, Python, SQL",
    "Frameworks: React, Next.js, Node.js, Tailwind CSS",
    "Tools: Git, Docker, Figma, Netlify, AWS",
  ]);
  for (const line of lines) {
    assert.match(textOf(line.querySelector("strong")), /^\w+:$/, `${textOf(line)} has no bold label`);
  }
  await unmount();
});

test("references show a bold name, italic title and company, and email · phone", async () => {
  const { container, unmount } = await renderTemplate(harvardResumeFixture);
  const entries = entriesOf(sectionOf(container, "References"));
  const expected = [
    ["Maria Santos", "Engineering Manager, Northwind Labs", "maria.santos@northwind.io · +63 917 555 0142"],
    ["David Chen", "CTO, Brightline Studio", "david@brightline.studio · +1 415 555 0199"],
  ];
  assert.equal(entries.length, expected.length, "References should have two entries");
  entries.forEach((entry, index) => {
    const [name, role] = entry.querySelectorAll("p");
    assert.deepEqual([...entry.querySelectorAll("p")].map(textOf), expected[index]);
    assert.match(name.className, /\bfont-bold\b/, `${expected[index][0]} is not bold`);
    assert.match(role.className, /\bitalic\b/, `${expected[index][1]} is not italic`);
  });
  await unmount();
});

test("a blank or whitespace-only reference field leaves no stray separator", async () => {
  const [first] = harvardResumeFixture.references.items;
  const resume = {
    ...harvardResumeFixture,
    references: {
      ...harvardResumeFixture.references,
      items: [{ ...first, title: "  ", company: "Northwind Labs", email: "maria@northwind.io", phone: "   " }],
    },
  };
  const { container, unmount } = await renderTemplate(resume);
  const [, role, contact] = entriesOf(sectionOf(container, "References"))[0].querySelectorAll("p");
  assert.equal(role.textContent, "Northwind Labs");
  assert.equal(contact.textContent, "maria@northwind.io");
  await unmount();
});

test("Summary to Skills show on sheet 1 and References on sheet 2", async () => {
  const { container, unmount } = await renderTemplate(harvardResumeFixture);
  const sheets = [...container.querySelectorAll("article")];
  assert.deepEqual(
    sheets.map((sheet) => [...sheet.querySelectorAll("h2")].map(textOf)),
    [["Summary", "Education", "Experience", "Skills"], ["References"]],
  );
  await unmount();
});

test("the body sections follow settings.sectionOrder, with References last", async () => {
  const sectionOrder = ["skills", "experience", "education", "summary"] satisfies SectionKey[];
  const resume = { ...harvardResumeFixture, settings: { ...harvardResumeFixture.settings, sectionOrder } };
  const { container, unmount } = await renderTemplate(resume);
  assert.deepEqual(
    [...container.querySelectorAll("article")].map((sheet) => [...sheet.querySelectorAll("h2")].map(textOf)),
    [["Skills", "Experience", "Education", "Summary"], ["References"]],
  );
  await unmount();
});

test("section headings are uppercase Fjalla One in the accent with an accent rule", async () => {
  const { container, unmount } = await renderTemplate(harvardResumeFixture);
  const headings = [...container.querySelectorAll("h2")];
  assert.equal(headings.length, 5, "the template should show five section headings");
  for (const heading of headings) {
    for (const utility of ["uppercase", "font-display", "text-resume-accent", "border-b", "border-resume-accent", "break-after-avoid"]) {
      assert.ok(heading.classList.contains(utility), `${textOf(heading)} heading has no ${utility}`);
    }
  }
  await unmount();
});

test("the sheets are A4 with the page footers 1 / 2 and 2 / 2", async () => {
  const { container, unmount } = await renderTemplate(harvardResumeFixture);
  const sheets = [...container.querySelectorAll("article")];
  assert.equal(sheets.length, 2, "the template should show two sheets");
  sheets.forEach((sheet, index) => {
    for (const utility of ["w-[210mm]", "h-[297mm]"]) {
      assert.ok(sheet.classList.contains(utility), `sheet ${index + 1} has no ${utility}`);
    }
    assert.equal(textOf(sheet.querySelector("footer")), `${index + 1} / 2`);
  });
  await unmount();
});

test("a hidden or empty body section does not show", async () => {
  const resume = {
    ...harvardResumeFixture,
    summary: { ...harvardResumeFixture.summary, text: "   " },
    experience: { ...harvardResumeFixture.experience, visible: false },
  };
  const { container, unmount } = await renderTemplate(resume);
  assert.deepEqual(
    [...container.querySelectorAll("article")].map((sheet) => [...sheet.querySelectorAll("h2")].map(textOf)),
    [["Education", "Skills"], ["References"]],
  );
  await unmount();
});

test("hidden or empty References drop their sheet, leaving the footer 1 / 1", async () => {
  for (const references of [
    { ...harvardResumeFixture.references, visible: false },
    { ...harvardResumeFixture.references, items: [] },
  ]) {
    const { container, unmount } = await renderTemplate({ ...harvardResumeFixture, references });
    assert.deepEqual(
      [...container.querySelectorAll("article")].map((sheet) => [...sheet.querySelectorAll("h2")].map(textOf)),
      [["Summary", "Education", "Experience", "Skills"]],
    );
    assert.deepEqual([...container.querySelectorAll("article footer")].map(textOf), ["1 / 1"]);
    await unmount();
  }
});

test("blank entries, bullets and skills inside a shown section do not show", async () => {
  const [school] = harvardResumeFixture.education.items;
  const [job] = harvardResumeFixture.experience.items;
  const [group] = harvardResumeFixture.skills.items;
  const [reference] = harvardResumeFixture.references.items;
  const resume = {
    ...harvardResumeFixture,
    education: {
      visible: true,
      items: [school, { ...school, id: "blank", school: "", location: " ", degree: "", dates: "" }],
    },
    experience: {
      visible: true,
      items: [
        { ...job, bullets: ["", "Shipped", "  "] },
        { ...job, id: "blank", company: "", title: "", location: "", dates: " ", bullets: [" "] },
      ],
    },
    skills: {
      visible: true,
      items: [
        { ...group, items: ["Git", " "] },
        { ...group, id: "label", label: "Frameworks", items: [] },
        { ...group, id: "blank", label: " ", items: [""] },
      ],
    },
    references: {
      ...harvardResumeFixture.references,
      items: [reference, { ...reference, id: "blank", name: "", title: " ", company: "", email: "", phone: "" }],
    },
  };
  const { container, unmount } = await renderTemplate(resume);
  assert.equal(entriesOf(sectionOf(container, "Education")).length, 1, "the blank education entry shows");
  const jobs = entriesOf(sectionOf(container, "Experience"));
  assert.equal(jobs.length, 1, "the blank experience entry shows");
  assert.deepEqual([...jobs[0].querySelectorAll("li")].map(textOf), ["Shipped"]);
  assert.deepEqual(entriesOf(sectionOf(container, "Skills")).map(textOf), [`${group.label}: Git`]);
  assert.equal(entriesOf(sectionOf(container, "References")).length, 1, "the blank reference shows");
  await unmount();
});
