import { after, test } from "node:test";
import assert from "node:assert/strict";
import { exampleResume } from "../../lib/example-resume.ts";
import type { SectionKey } from "../../lib/resume-schema.ts";
import { closeDom, renderTemplate, templateSources, textOf } from "./harvard-test-dom.ts";

after(closeDom);

test("HarvardTemplate takes its accent from resume.settings.accentColor", async () => {
  for (const accentColor of ["#1F3A5F", "#7A1F2B"]) {
    const resume = { ...exampleResume, settings: { ...exampleResume.settings, accentColor } };
    const { container, unmount } = await renderTemplate(resume);
    const root = container.firstElementChild;
    assert.ok(root instanceof window.HTMLElement, "the template rendered nothing");
    assert.equal(root.style.getPropertyValue("--resume-accent"), accentColor);
    assert.match(root.className, /\[print-color-adjust:exact\]/, "the resume root doesn't print its colours");
    await unmount();
  }
});

// jsdom has no layout, so the browser check is by hand: a long URL in a header link, bullet or
// summary must wrap at the page's content width. Unwrapped, the page clips it.
test("HarvardTemplate wraps strings too long for a line, so the page doesn't clip them", async () => {
  const { container, unmount } = await renderTemplate(exampleResume);
  assert.match(container.firstElementChild?.className ?? "", /(^|\s)wrap-anywhere(\s|$)/);
  // A location or date doesn't shrink, so without a limit a long one squeezes its neighbour to
  // one letter per line and runs off the page.
  const rightFields = [...container.querySelectorAll("p.text-right")];
  assert.ok(rightFields.length > 0, "no right-hand entry fields");
  for (const field of rightFields) {
    assert.match(field.className, /(^|\s)max-w-1\/2(\s|$)/, `${textOf(field)} has no width limit`);
  }
  await unmount();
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
  const { container, unmount } = await renderTemplate(exampleResume);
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
  const { container, unmount } = await renderTemplate(exampleResume);
  assert.deepEqual([...container.querySelectorAll("header p")].map(textOf), [
    "alex.rivera@email.com · +63 912 345 6789 · Manila, Philippines",
    "linkedin.com/in/alexrivera · github.com/arivera",
  ]);
  const links = container.querySelectorAll("header a");
  assert.equal(links.length, exampleResume.header.links.length, "the links are not anchors");
  for (const link of links) {
    assert.match(link.className, /\bunderline\b/, `${textOf(link)} is not underlined`);
  }
  await unmount();
});

test("the summary shows as typed", async () => {
  const { container, unmount } = await renderTemplate(exampleResume);
  assert.deepEqual(entriesOf(sectionOf(container, "Summary")).map(textOf), [exampleResume.summary.text]);
  await unmount();
});

test("education and experience entries show bold heading, right-aligned location and italic subheading and dates", async () => {
  const { container, unmount } = await renderTemplate(exampleResume);
  const expected = {
    Education: exampleResume.education.items.map((item) => [item.school, item.location, item.degree, item.dates]),
    Experience: exampleResume.experience.items.map((item) => [item.company, item.location, item.title, item.dates]),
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
  const { container, unmount } = await renderTemplate(exampleResume);
  const entries = entriesOf(sectionOf(container, "Experience"));
  entries.forEach((entry, index) => {
    const { company, bullets } = exampleResume.experience.items[index];
    const list = entry.querySelector("ul");
    assert.ok(list, `${company} has no bullet list`);
    assert.match(list.className, /\blist-disc\b/, `${company} bullets have no disc markers`);
    assert.deepEqual([...list.querySelectorAll("li")].map(textOf), bullets);
  });
  await unmount();
});

test("skills show a bold label and comma-separated items", async () => {
  const { container, unmount } = await renderTemplate(exampleResume);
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

test("a skill group with a blank or whitespace-only label shows only its skills, with no colon or empty bold", async () => {
  const [group] = exampleResume.skills.items;
  for (const label of ["", "  "]) {
    const resume = { ...exampleResume, skills: { visible: true, items: [{ ...group, label, items: ["Git"] }] } };
    const { container, unmount } = await renderTemplate(resume);
    const [line] = entriesOf(sectionOf(container, "Skills"));
    assert.equal(line.textContent, "Git");
    assert.equal(line.querySelector("strong"), null);
    await unmount();
  }
});

test("a skill group with a label shows the bold label, one space, then its skills separated by commas", async () => {
  const [group] = exampleResume.skills.items;
  const resume = {
    ...exampleResume,
    skills: { visible: true, items: [{ ...group, label: "Tools", items: ["Git", "Docker"] }] },
  };
  const { container, unmount } = await renderTemplate(resume);
  const [line] = entriesOf(sectionOf(container, "Skills"));
  assert.equal(line.textContent, "Tools: Git, Docker");
  const label = line.querySelector("strong");
  assert.ok(label, "the label is not in a <strong>");
  assert.equal(label.textContent, "Tools:");
  assert.match(label.className, /\bfont-bold\b/, "the label is not bold");
  await unmount();
});

test("references show a bold name, italic title and company, and email · phone", async () => {
  const { container, unmount } = await renderTemplate(exampleResume);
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
  const [first] = exampleResume.references.items;
  const resume = {
    ...exampleResume,
    references: {
      ...exampleResume.references,
      items: [{ ...first, title: "  ", company: "Northwind Labs", email: "maria@northwind.io", phone: "   " }],
    },
  };
  const { container, unmount } = await renderTemplate(resume);
  const [, role, contact] = entriesOf(sectionOf(container, "References"))[0].querySelectorAll("p");
  assert.equal(role.textContent, "Northwind Labs");
  assert.equal(contact.textContent, "maria@northwind.io");
  await unmount();
});

// The section headings in the order they show.
const headingsOf = (container: HTMLElement) => [...container.querySelectorAll("h2")].map(textOf);

test("the header, Summary to Skills and References show in one flow, for the preview to split into pages", async () => {
  const { container, unmount } = await renderTemplate(exampleResume);
  const root = container.firstElementChild;
  assert.ok(root instanceof window.HTMLElement, "the template rendered nothing");
  assert.deepEqual(
    [...root.children].map((child) => (child.tagName === "HEADER" ? "header" : textOf(child.querySelector("h2")))),
    ["header", "Summary", "Education", "Experience", "Skills", "References"],
  );
  // The pages, their margins and footers are drawn by the preview, not the template.
  assert.equal(container.querySelector("article, footer"), null, "the template draws its own sheets");
  await unmount();
});

test("the resume body is Roboto 10pt with 1.5 line height in black ink", async () => {
  const { container, unmount } = await renderTemplate(exampleResume);
  const root = container.firstElementChild;
  assert.ok(root instanceof window.HTMLElement, "the template rendered nothing");
  for (const utility of ["font-sans", "text-[10pt]", "leading-[1.5]", "text-ink"]) {
    assert.ok(root.classList.contains(utility), `the resume root has no ${utility}`);
  }
  await unmount();
});

test("the body sections follow settings.sectionOrder, with References last", async () => {
  const sectionOrder = ["skills", "experience", "education", "summary"] satisfies SectionKey[];
  const resume = { ...exampleResume, settings: { ...exampleResume.settings, sectionOrder } };
  const { container, unmount } = await renderTemplate(resume);
  assert.deepEqual(headingsOf(container), ["Skills", "Experience", "Education", "Summary", "References"]);
  await unmount();
});

test("section headings are uppercase Fjalla One in the accent with an accent rule", async () => {
  const { container, unmount } = await renderTemplate(exampleResume);
  const headings = [...container.querySelectorAll("h2")];
  assert.equal(headings.length, 5, "the template should show five section headings");
  for (const heading of headings) {
    for (const utility of ["uppercase", "font-display", "text-resume-accent", "border-b", "border-resume-accent", "break-after-avoid"]) {
      assert.ok(heading.classList.contains(utility), `${textOf(heading)} heading has no ${utility}`);
    }
  }
  await unmount();
});

test("a hidden or empty body section does not show", async () => {
  const resume = {
    ...exampleResume,
    summary: { ...exampleResume.summary, text: "   " },
    experience: { ...exampleResume.experience, visible: false },
  };
  const { container, unmount } = await renderTemplate(resume);
  assert.deepEqual(headingsOf(container), ["Education", "Skills", "References"]);
  await unmount();
});

test("hidden or empty References do not show", async () => {
  for (const references of [
    { ...exampleResume.references, visible: false },
    { ...exampleResume.references, items: [] },
  ]) {
    const { container, unmount } = await renderTemplate({ ...exampleResume, references });
    assert.deepEqual(headingsOf(container), ["Summary", "Education", "Experience", "Skills"]);
    await unmount();
  }
});

test("blank entries, bullets and skills inside a shown section do not show", async () => {
  const [school] = exampleResume.education.items;
  const [job] = exampleResume.experience.items;
  const [group] = exampleResume.skills.items;
  const [reference] = exampleResume.references.items;
  const resume = {
    ...exampleResume,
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
      ...exampleResume.references,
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
