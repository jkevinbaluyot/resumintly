import { after, test } from "node:test";
import assert from "node:assert/strict";
import { exampleResume } from "../../lib/example-resume.ts";
import type { Resume, SectionKey } from "../../lib/resume-schema.ts";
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

test("the Harvard template never injects HTML", () => {
  assert.ok("harvard-inline-markdown.tsx" in templateSources, "the inline Markdown component is not checked");
  for (const [file, source] of Object.entries(templateSources)) {
    assert.doesNotMatch(source, /dangerouslySetInnerHTML|innerHTML|outerHTML|insertAdjacentHTML/i, `${file} injects HTML`);
  }
});

// The test loader resolves every @/lib import, so only these pure helpers may be imported.
const allowedLibImports = [
  "@/lib/header-links",
  "@/lib/inline-markdown",
  "@/lib/join-present",
  "@/lib/resume-schema",
  "@/lib/resume-sections",
];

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

test("the summary shows its Markdown as formatting, with the markers gone", async () => {
  const { container, unmount } = await renderTemplate(exampleResume);
  const entries = entriesOf(sectionOf(container, "Summary"));
  assert.deepEqual(entries.map(textOf), [exampleResume.summary.text.replace("*mentoring*", "mentoring")]);
  assert.deepEqual([...entries[0].querySelectorAll("em")].map(textOf), ["mentoring"]);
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

test("experience bullets show their Markdown as formatting in a disc list, with the markers gone", async () => {
  const { container, unmount } = await renderTemplate(exampleResume);
  const entries = entriesOf(sectionOf(container, "Experience"));
  entries.forEach((entry, index) => {
    const { company, bullets } = exampleResume.experience.items[index];
    const list = entry.querySelector("ul");
    assert.ok(list, `${company} has no bullet list`);
    assert.match(list.className, /\blist-disc\b/, `${company} bullets have no disc markers`);
    assert.deepEqual(
      [...list.querySelectorAll("li")].map(textOf),
      bullets.map((bullet) => bullet.replace("**38%**", "38%")),
    );
  });
  const bold = sectionOf(container, "Experience").querySelectorAll("li strong");
  assert.deepEqual([...bold].map(textOf), ["38%"]);
  await unmount();
});

// The example resume with `text` as its summary and as the first job's only bullet.
const withFreeText = (text: string) => {
  const [job] = exampleResume.experience.items;
  return {
    ...exampleResume,
    summary: { ...exampleResume.summary, text },
    experience: { ...exampleResume.experience, items: [{ ...job, bullets: [text] }] },
  };
};

// The two elements that show the free text of a resume from withFreeText.
const freeTextOf = (container: HTMLElement) => {
  const summary = entriesOf(sectionOf(container, "Summary"))[0];
  const bullet = sectionOf(container, "Experience").querySelector("li");
  assert.ok(bullet, "the bullet does not show");
  return [summary, bullet];
};

test("a plain-text summary and bullet keep the markup they had before Markdown", async () => {
  const text = "Shipped a design system to four teams";
  const { container, unmount } = await renderTemplate(withFreeText(text));
  const [summary, bullet] = freeTextOf(container);
  assert.equal(summary.outerHTML, `<p>${text}</p>`);
  assert.equal(bullet.outerHTML, `<li class="pl-[0.5mm]">${text}</li>`);
  await unmount();
});

test("Markdown adds only strong, em and a inside a summary or bullet", async () => {
  const { container, unmount } = await renderTemplate(
    withFreeText("**Led** a *team* on [site](https://a.com) and ***both*** **[bold link](https://b.com)**"),
  );
  for (const element of freeTextOf(container)) {
    const tags = new Set([...element.querySelectorAll("*")].map((child) => child.tagName));
    assert.deepEqual([...tags].sort(), ["A", "EM", "STRONG"]);
    assert.equal(textOf(element), "Led a team on site and both bold link");
  }
  await unmount();
});

test("a link in the summary or a bullet goes to its URL", async () => {
  const { container, unmount } = await renderTemplate(withFreeText("See [site](https://a.com) for more"));
  for (const element of freeTextOf(container)) {
    const links = [...element.querySelectorAll("a")];
    assert.deepEqual(links.map((link) => [textOf(link), link.getAttribute("href")]), [["site", "https://a.com"]]);
    assert.equal(textOf(element), "See site for more");
  }
  await unmount();
});

test("unsafe input in the summary or a bullet shows as typed, with no link or script", async () => {
  for (const text of [
    "<script>alert(1)</script>",
    "[x](javascript:alert(1))",
    "[x](data:text/html,hello) and <img src=x onerror=alert(1)>",
  ]) {
    const { container, unmount } = await renderTemplate(withFreeText(text));
    for (const element of freeTextOf(container)) {
      assert.equal(element.textContent, text);
      assert.equal(element.children.length, 0, `${text} created an element`);
    }
    assert.equal(container.querySelector("script"), null, `${text} created a script`);
    await unmount();
  }
});

test("Markdown markers in other fields still show as typed", async () => {
  const [school] = exampleResume.education.items;
  const [job] = exampleResume.experience.items;
  const [group] = exampleResume.skills.items;
  const [reference] = exampleResume.references.items;
  const resume = {
    ...exampleResume,
    header: { ...exampleResume.header, fullName: "**Alex** Rivera" },
    education: {
      ...exampleResume.education,
      items: [{ ...school, school: "**State** University", degree: "*B.S.* Physics" }],
    },
    experience: {
      ...exampleResume.experience,
      items: [{ ...job, company: "**Acme**", title: "[Lead](https://a.com)" }],
    },
    skills: {
      ...exampleResume.skills,
      items: [{ ...group, label: "*Tools*", items: ["**Git**", "[Docker](https://a.com)"] }],
    },
    references: {
      ...exampleResume.references,
      items: [{ ...reference, name: "**Maria** Santos", title: "*Manager*", company: "Northwind" }],
    },
  };
  const { container, unmount } = await renderTemplate(resume);
  assert.equal(textOf(container.querySelector("header h1")), "**Alex** Rivera");
  const [schoolName, , degree] = entriesOf(sectionOf(container, "Education"))[0].querySelectorAll("p");
  assert.deepEqual([schoolName, degree].map(textOf), ["**State** University", "*B.S.* Physics"]);
  const [company, , jobTitle] = entriesOf(sectionOf(container, "Experience"))[0].querySelectorAll("p");
  assert.deepEqual([company, jobTitle].map(textOf), ["**Acme**", "[Lead](https://a.com)"]);
  assert.deepEqual(entriesOf(sectionOf(container, "Skills")).map(textOf), ["*Tools*: **Git**, [Docker](https://a.com)"]);
  const [name, role] = entriesOf(sectionOf(container, "References"))[0].querySelectorAll("p");
  assert.deepEqual([name, role].map(textOf), ["**Maria** Santos", "*Manager*, Northwind"]);
  for (const title of ["Education", "Skills", "References"]) {
    assert.equal(sectionOf(container, title).querySelector("em, a"), null, `${title} parsed Markdown`);
  }
  assert.equal(container.querySelector("header h1 strong"), null, "the name parsed Markdown");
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

// A resume with Markdown links in its summary and bullets, on top of the fixture's header links.
const withMarkdownLinks: Resume = {
  ...exampleResume,
  summary: { ...exampleResume.summary, text: "See [my site](https://example.com/site)." },
  experience: {
    ...exampleResume.experience,
    items: exampleResume.experience.items.map((item) => ({
      ...item,
      bullets: ["Built [a tool](https://example.com/tool)."],
    })),
  },
};

test("by default the template renders real headings and links", async () => {
  const { container, unmount } = await renderTemplate(withMarkdownLinks);
  assert.equal(container.querySelectorAll("h1").length, 1);
  assert.ok(container.querySelectorAll("h2").length > 0, "no section headings");
  assert.ok(container.querySelector('a[href="https://example.com/site"]'), "no summary link");
  assert.ok(container.querySelector('a[href="https://example.com/tool"]'), "no bullet link");
  assert.ok(container.querySelector('a[href="https://linkedin.com/in/alexrivera"]'), "no header link");
  await unmount();
});

test("in decorative mode the template adds no headings or links, and shows the same text", async () => {
  const plain = await renderTemplate(withMarkdownLinks);
  const expected = textOf(plain.container);
  await plain.unmount();

  const { container, unmount } = await renderTemplate(withMarkdownLinks, true);
  assert.equal(container.querySelector("h1, h2, h3, h4, h5, h6"), null);
  assert.equal(container.querySelector("a"), null);
  assert.equal(textOf(container), expected);
  await unmount();
});

test("in decorative mode the name and section titles keep their looks", async () => {
  const plain = await renderTemplate(exampleResume);
  const name = plain.container.querySelector("h1")?.className;
  const titles = [...plain.container.querySelectorAll("h2")].map((title) => [title.textContent, title.className]);
  await plain.unmount();

  const { container, unmount } = await renderTemplate(exampleResume, true);
  assert.equal(container.querySelector("header > div")?.className, name);
  assert.deepEqual(
    [...container.querySelectorAll("section")].map((section) => {
      const title = section.firstElementChild;
      return [title?.textContent, title?.className];
    }),
    titles,
  );
  await unmount();
});

// Whether one of the "follows its title" margin resets in `element`'s classes applies to it.
const followsTitle = (element: Element) =>
  [...element.className.matchAll(/\[([^\s]+)\+&\]:mt-0/g)].some(([, selector]) => element.matches(`${selector} + *`));

for (const decorative of [false, true]) {
  test(`only the first entry under a title drops its top margin (decorative: ${decorative})`, async () => {
    const { container, unmount } = await renderTemplate(exampleResume, decorative);
    const entrySelector = ":scope > .mt-\\[2\\.5mm\\]";
    const sections = [...container.querySelectorAll("section")].filter((section) => section.querySelector(entrySelector));
    assert.ok(sections.length > 0, "the fixture has no entries to check");
    for (const section of sections) {
      const entries = [...section.querySelectorAll(entrySelector)];
      assert.deepEqual(
        entries.map(followsTitle),
        entries.map((_, index) => index === 0),
        `wrong margins in ${section.firstElementChild?.textContent}`,
      );
    }
    await unmount();
  });
}

// Paged.js continues a section that runs past a page in a copy of the <section> without its
// title, so there no entry follows a title and every one keeps its top margin.
test("in a section continued on the next page, no entry drops its top margin", async () => {
  for (const decorative of [false, true]) {
    const { container, unmount } = await renderTemplate(exampleResume, decorative);
    const experience = [...container.querySelectorAll("section")].find(
      (section) => section.firstElementChild?.textContent === "Experience",
    );
    assert.ok(experience, "the fixture has no Experience section");
    experience.firstElementChild?.remove();
    const entries = [...experience.querySelectorAll(":scope > .mt-\\[2\\.5mm\\]")];
    assert.ok(entries.length > 1, "the fixture has too few experience entries to check");
    assert.deepEqual(entries.map(followsTitle), entries.map(() => false), `decorative: ${decorative}`);
    await unmount();
  }
});
