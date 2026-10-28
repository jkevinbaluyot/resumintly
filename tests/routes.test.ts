import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const outDir = join(import.meta.dirname, "..", "out");

// Netlify serves /foo from foo.html (pretty URLs), so each route needs its own HTML file.
const routes = [
  { path: "/", file: "index.html", indexable: true },
  { path: "/builder", file: "builder.html", indexable: false },
  { path: "/privacy", file: "privacy.html", indexable: true },
];

for (const { path, file } of routes) {
  test(`${path} is exported as a static HTML page`, () => {
    const htmlPath = join(outDir, file);
    assert.ok(existsSync(htmlPath), `out/${file} is missing for ${path}`);

    const html = readFileSync(htmlPath, "utf8");
    assert.match(html, /^<!DOCTYPE html>/i);
    assert.match(html, /<html lang="en"/);
    assert.match(html, /<title>Resumaker<\/title>/);
  });
}

// Matches a robots meta tag by attributes, regardless of their order or how the tag is closed.
const robotsMeta = (content: string) =>
  new RegExp(`<meta(?=[^>]*\\bname="robots")(?=[^>]*\\bcontent="${content}")[^>]*>`);

test("/builder is marked noindex, follow", () => {
  const html = readFileSync(join(outDir, "builder.html"), "utf8");
  assert.match(
    html,
    robotsMeta("noindex, follow"),
    'out/builder.html has no <meta name="robots" content="noindex, follow">',
  );
});

for (const { path, file } of routes.filter((route) => route.indexable)) {
  test(`${path} stays indexable`, () => {
    const html = readFileSync(join(outDir, file), "utf8");
    assert.doesNotMatch(
      html,
      robotsMeta("noindex[^\"]*"),
      `out/${file} has a noindex robots meta`,
    );
  });
}

// The server-rendered <main> element only, so checks don't pass on the inlined RSC payload.
const pageHtml = (file: string) => readFileSync(join(outDir, file), "utf8");

const mainPattern = /<main\b[^>]*>[\s\S]*?<\/main>/;
const headerPattern = /<header\b[^>]*>[\s\S]*?<\/header>/;
const footerPattern = /<footer\b[^>]*>[\s\S]*?<\/footer>/;

// The first server-rendered element matching `pattern` in out/<file>, so checks don't pass on the RSC payload.
const firstElement = (file: string, pattern: RegExp, name: string, html = pageHtml(file)) => {
  const element = html.match(pattern);
  assert.ok(element, `out/${file} has no ${name}`);
  return element[0];
};

const privacyMain = () => firstElement("privacy.html", mainPattern, "<main>");

test("/privacy says resume data stays in the browser", () => {
  assert.ok(
    privacyMain().includes("Your resume data stays in your browser and is never uploaded."),
    "<main> in out/privacy.html is missing the data-stays-in-the-browser sentence",
  );
});

test("/privacy states localStorage, no accounts, no analytics and no cookies", () => {
  const main = privacyMain();
  for (const claim of [/localStorage/, /no accounts/i, /no analytics/i, /no cookies/i]) {
    assert.match(main, claim, `<main> in out/privacy.html does not state ${claim.source}`);
  }
});

// Matches an <a> tag by its href, regardless of attribute order.
const linkTo = (href: string) => new RegExp(`<a(?=[^>]*\\bhref="${href}")[^>]*>`);

test("/privacy links back to / and /builder", () => {
  const main = privacyMain();
  for (const href of ["/", "/builder"]) {
    assert.match(main, linkTo(href), `<main> in out/privacy.html has no <a href="${href}">`);
  }
});

const builderElement = (pattern: RegExp, name: string) => firstElement("builder.html", pattern, name);

const sectionRail = () =>
  builderElement(/<nav\b(?=[^>]*\baria-label="Sections")[^>]*>[\s\S]*?<\/nav>/, '<nav aria-label="Sections">');
const builderMain = () => builderElement(mainPattern, "<main>");

// The visible text of some markup, with tags removed and whitespace collapsed.
const textOf = (markup: string) => markup.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

// Matches an opening tag that has `attribute` (a regex source), regardless of attribute order.
const tagWith = (tag: string, attribute: string) => new RegExp(`<${tag}(?=[^>]*\\b${attribute})[^>]*>`);

test("/builder rail lists the sections in order with Style last", () => {
  const rail = sectionRail();
  const labels = [...rail.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)].map(([html]) => textOf(html));
  assert.deepEqual(labels, [
    "Header",
    "Summary",
    "Education",
    "Experience",
    "Skills",
    "References",
    "Style",
  ]);
  for (const icon of ["user", "text-align-start", "graduation-cap", "briefcase", "star", "users", "palette"]) {
    assert.match(rail, new RegExp(`lucide-${icon}\\b`), `rail has no ${icon} icon`);
  }
});

test("/builder rail marks the fixture's active section (Experience) as current", () => {
  const current = [...sectionRail().matchAll(/<button\b[^>]*aria-current="true"[^>]*>[\s\S]*?<\/button>/g)];
  assert.equal(current.length, 1, "exactly one rail item should be aria-current");
  assert.equal(textOf(current[0][0]), "Experience");
});

test("/builder renders an editor pane and a preview pane that scroll on their own", () => {
  const main = builderMain();
  const editor = main.match(tagWith("section", 'aria-label="Editor"'));
  const preview = main.match(tagWith("section", 'aria-label="Preview"'));
  assert.ok(editor, "<main> has no Editor pane");
  assert.ok(preview, "<main> has no Preview pane");
  assert.ok(main.indexOf(editor[0]) < main.indexOf(preview[0]), "the editor pane should come before the preview");
  for (const pane of [editor[0], preview[0]]) {
    assert.match(pane, /\boverflow-y-auto\b/, `${pane} does not scroll on its own`);
  }
  assert.match(editor[0], /\bbg-dot-grid\b/, "the editor pane has no dot grid");
});

const builderHeader = () => builderElement(headerPattern, "<header>");

// The markup of the <button> or <a> whose opening tag has `attribute`, up to its closing tag.
const controlWith = (markup: string, attribute: string) => {
  const control = markup.match(
    new RegExp(`<(button|a)(?=[^>]*\\b${attribute})[^>]*>[\\s\\S]*?</\\1>`),
  );
  assert.ok(control, `no <button> or <a> with ${attribute}`);
  return control[0];
};

// The markup of the first <button> or <a> whose visible text is exactly `label`.
const controlLabelled = (markup: string, label: string) => {
  const control = [...markup.matchAll(/<(button|a)\b[^>]*>[\s\S]*?<\/\1>/g)].find(
    ([html]) => textOf(html) === label,
  );
  assert.ok(control, `no <button> or <a> labelled "${label}"`);
  return control[0];
};

test("/builder header shows its items left to right with their icons", () => {
  const header = builderHeader();
  const text = textOf(header);
  const order = [
    "Resumaker",
    "by kevzz.dev",
    "Saved to this browser",
    "Delete",
    "Import JSON",
    "Export JSON",
    "Export PDF",
    "More",
  ];
  let from = 0;
  for (const item of order) {
    const at = text.indexOf(item, from);
    assert.ok(at >= from, `"${item}" is missing or out of order in the header: ${text}`);
    from = at + item.length;
  }
  assert.doesNotMatch(text, /Resumate\b/);

  const divider = header.search(/<hr\b|role="separator"/);
  assert.ok(divider > header.indexOf("Delete") && divider < header.indexOf("Import JSON"), "no divider between Delete and Import JSON");

  assert.match(header, /lucide-check\b/, "the saved status has no check icon");
  for (const [label, icon] of [
    ["Import JSON", "arrow-up-to-line"],
    ["Export JSON", "download"],
    ["Export PDF", "file"],
  ]) {
    assert.match(controlLabelled(header, label), new RegExp(`lucide-${icon}\\b`), `${label} has no ${icon} icon`);
  }
  assert.match(controlWith(header, 'aria-label="Delete resume"'), /lucide-trash-2\b/, "Delete has no trash icon");
});

test("/builder header and section rail are hidden in print", () => {
  assert.match(builderHeader(), /^<header\b[^>]*\bprint:hidden\b/);
  assert.match(sectionRail(), /^<nav\b[^>]*\bprint:hidden\b/);
});

test("/builder kevzz.dev credit is a plain followed link", () => {
  const credit = builderHeader().match(tagWith("a", 'href="https://kevzz.dev"'));
  assert.ok(credit, 'the header has no <a href="https://kevzz.dev">');
  assert.doesNotMatch(credit[0], /\brel=|\btarget=/);
});

test("/builder More menu is a native popover with Start blank and a Privacy link", () => {
  const header = builderHeader();
  // React writes the attribute as popoverTarget; HTML attribute names are case-insensitive.
  const more = controlWith(header, "[pP]opover[tT]arget=");
  assert.equal(textOf(more), "More");
  assert.match(more, /lucide-ellipsis\b/, "More has no ellipsis icon");
  const target = more.match(/popovertarget="([^"]+)"/i);
  assert.ok(target);
  const menu = header.match(new RegExp(`<ul(?=[^>]*\\bid="${target[1]}")(?=[^>]*\\bpopover)[^>]*>[\\s\\S]*?</ul>`));
  assert.ok(menu, `no <ul popover id="${target[1]}"> for the More button`);
  assert.equal(textOf(controlLabelled(menu[0], "Start blank")), "Start blank");
  assert.match(controlLabelled(menu[0], "Privacy"), linkTo("/privacy"));
  assert.doesNotMatch(menu[0], /role="menu/, "the menu is a plain list, not an ARIA menu");
});

test("/builder More menu closes when Start blank is picked", () => {
  const header = builderHeader();
  const target = controlWith(header, "[pP]opover[tT]arget=").match(/popovertarget="([^"]+)"/i);
  assert.ok(target);
  const startBlank = controlLabelled(header, "Start blank");
  assert.match(startBlank, new RegExp(`popovertarget="${target[1]}"`, "i"), "Start blank doesn't target the menu");
  assert.match(startBlank, /popovertargetaction="hide"/i, "Start blank doesn't hide the menu");
});

test("/builder More menu is anchored to the More button, not to the viewport", () => {
  const header = builderHeader();
  const more = controlWith(header, "[pP]opover[tT]arget=");
  const anchor = more.match(/\[anchor-name:(--[\w-]+)\]/);
  assert.ok(anchor, "the More button is not an anchor");
  const menu = header.match(tagWith("ul", "popover"));
  assert.ok(menu);
  assert.ok(menu[0].includes(`[position-anchor:${anchor[1]}]`), "the menu is not positioned from the More button");
});

test("/builder header controls are named by their labels, Delete as Delete resume", () => {
  const header = builderHeader();
  const del = controlWith(header, 'aria-label="Delete resume"');
  assert.equal(textOf(del), "Delete");
  for (const label of ["Import JSON", "Export JSON", "Export PDF", "Start blank"]) {
    const control = controlLabelled(header, label);
    assert.match(control, /^<button\b[^>]*\btype="button"/, `${label} is not a button`);
    assert.doesNotMatch(control.match(/^<[^>]*>/)?.[0] ?? "", /aria-label=/, `${label} overrides its visible name`);
  }
});

const homeMain = () => firstElement("index.html", mainPattern, "<main>");

test("/ renders the site header and footer as on /privacy", () => {
  const html = pageHtml("index.html");
  const privacyHtml = pageHtml("privacy.html");
  const header = firstElement("index.html", headerPattern, "<header>", html);
  const footer = firstElement("index.html", footerPattern, "<footer>", html);
  const main = firstElement("index.html", mainPattern, "<main>", html);
  assert.equal(header, firstElement("privacy.html", headerPattern, "<header>", privacyHtml), "the header differs from /privacy");
  assert.equal(footer, firstElement("privacy.html", footerPattern, "<footer>", privacyHtml), "the footer differs from /privacy");
  assert.match(textOf(header), /^Resumaker$/);
  assert.match(textOf(footer), /^© \d{4} Resumaker GitHub Privacy Report an issue$/);
  assert.ok(html.indexOf(header) < html.indexOf(main), "the header should come before <main>");
  assert.ok(html.indexOf(main) < html.indexOf(footer), "the footer should come after <main>");
});

test("/ hero shows the heading, intro, both calls to action and the privacy note in order", () => {
  const main = homeMain();
  const h1 = main.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/);
  assert.ok(h1, "<main> in out/index.html has no <h1>");
  assert.equal(textOf(h1[0]), "Harvard-style resume, ready to print.");
  assert.match(h1[0], /^<h1\b[^>]*\bfont-display\b/, "the heading is not in the display font (Fjalla One)");
  const accent = h1[0].match(/<span\b[^>]*\btext-accent\b[^>]*>([\s\S]*?)<\/span>/);
  assert.ok(accent, "the heading's second line is not in the accent colour");
  assert.equal(textOf(accent[1]), "ready to print.");

  const text = textOf(main);
  const order = [
    "Harvard-style resume, ready to print.",
    "Fill in a simple form and export a clean A4 PDF. No account needed, and everything stays in your browser.",
    "Create new resume",
    "Import JSON",
    "Your resume is saved in this browser only",
  ];
  let from = 0;
  for (const item of order) {
    const at = text.indexOf(item, from);
    assert.ok(at >= from, `"${item}" is missing or out of order in <main>: ${text}`);
    from = at + item.length;
  }
  assert.doesNotMatch(text, /Resumate\b/);

  assert.match(controlLabelled(main, "Create new resume"), /lucide-plus\b/, "Create new resume has no plus icon");
  assert.match(controlLabelled(main, "Import JSON"), /lucide-arrow-up-to-line\b/, "Import JSON has no upload icon");
  assert.match(main, /lucide-lock\b/, "the privacy note has no lock icon");
  for (const icon of main.match(/<svg\b[^>]*>/g) ?? []) {
    assert.match(icon, /aria-hidden="true"/, `${icon} is not hidden from assistive technology`);
  }
});

test("/ hero is centred", () => {
  assert.match(homeMain(), /^<main\b[^>]*\bitems-center\b[^>]*\bjustify-center\b/, "<main> does not centre the hero");
  assert.match(homeMain(), tagWith("div", 'class="[^"]*\\btext-center\\b'), "the hero copy is not centred");
});

test("/ is static HTML with one <h1> and a plain link to /builder", () => {
  const html = pageHtml("index.html");
  assert.equal(html.match(/<h1\b/g)?.length, 1, "out/index.html should have exactly one <h1>");
  const main = homeMain();
  assert.ok(main.includes("<h1"), "the <h1> is not server-rendered inside <main>");
  const create = controlLabelled(main, "Create new resume");
  assert.match(create, /^<a\b/, "Create new resume is not a link");
  assert.match(create, linkTo("/builder"), 'Create new resume is not an <a href="/builder">');
  assert.doesNotMatch(create.match(/^<[^>]*>/)?.[0] ?? "", /\bonclick=|\brole=/i, "Create new resume relies on script");
});

test("/ Import JSON is a button named by its visible label", () => {
  const importJson = controlLabelled(homeMain(), "Import JSON");
  const openingTag = importJson.match(/^<[^>]*>/)?.[0] ?? "";
  assert.match(openingTag, /^<button\b[^>]*\btype="button"/, "Import JSON is not a <button type=\"button\">");
  assert.doesNotMatch(openingTag, /aria-label=|aria-labelledby=/, "Import JSON overrides its visible name");
  assert.doesNotMatch(openingTag, /\bdisabled\b/, "Import JSON is disabled");
});

test("/ stacks the calls to action and shrinks the heading below the sm breakpoint", () => {
  const main = homeMain();
  const create = controlLabelled(main, "Create new resume");
  const actions = main.slice(0, main.indexOf(create)).match(/<div\b[^>]*>(?![\s\S]*<div\b)/);
  assert.ok(actions, "no wrapper around the calls to action");
  assert.match(actions[0], /\bflex-col\b/, "the calls to action don't stack on small screens");
  assert.match(actions[0], /\bsm:flex-row\b/, "the calls to action don't sit side by side from sm up");
  const h1 = main.match(/<h1\b[^>]*>/)?.[0] ?? "";
  assert.match(h1, /\btext-4xl\b/, "the heading is too wide for a 390px screen");
  assert.match(h1, /\bsm:text-6xl\b/, "the heading is not full size from sm up");
});

// The Preview pane's markup, from its opening tag to the end of <main>.
const builderPreview = () => {
  const main = builderMain();
  const start = main.search(tagWith("section", 'aria-label="Preview"'));
  assert.ok(start >= 0, "<main> has no Preview pane");
  return main.slice(start);
};

// The resume sheets in the Preview pane, in order, each up to the next sheet.
const resumeSheets = () =>
  builderPreview()
    .split(/(?=<article\b[^>]*\baria-label="Page \d+ of \d+")/)
    .slice(1);

test("/builder preview shows the fixture's name in the accent colour and display font", () => {
  const preview = builderPreview();
  assert.match(preview, /style="--resume-accent:#1F3A5F"/, "the preview does not set the fixture's accent");
  const [first] = resumeSheets();
  assert.ok(first, "the preview has no resume sheet");
  const name = first.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/);
  assert.ok(name, "the first sheet has no <h1>");
  assert.equal(textOf(name[0]), "Alex Rivera");
  assert.match(name[0], /^<h1\b[^>]*\bfont-display\b/, "the name is not in Fjalla One");
  assert.match(name[0], /^<h1\b[^>]*\btext-resume-accent\b/, "the name is not in the accent colour");
  assert.doesNotMatch(name[0], /\buppercase\b/, "the name should not be uppercase");
});

test("/builder preview shows the contact line and the underlined, clickable links line", () => {
  const [first] = resumeSheets();
  assert.ok(first, "the preview has no resume sheet");
  const header = first.match(/<header\b[^>]*>[\s\S]*?<\/header>/);
  assert.ok(header, "the first sheet has no <header>");
  const lines = [...header[0].matchAll(/<p\b[^>]*>[\s\S]*?<\/p>/g)].map(([html]) => html);
  assert.deepEqual(lines.map(textOf), [
    "alex.rivera@email.com · +63 912 345 6789 · Manila, Philippines",
    "linkedin.com/in/alexrivera · github.com/arivera",
  ]);
  const links = [...lines[1].matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>([^<]*)<\/a>/g)];
  assert.deepEqual(
    links.map(([, href, text]) => [href, text]),
    [
      ["https://linkedin.com/in/alexrivera", "linkedin.com/in/alexrivera"],
      ["https://github.com/arivera", "github.com/arivera"],
    ],
  );
  for (const [link] of links) {
    assert.match(link, /\bunderline\b/, `${link} is not underlined`);
  }
});

// The <h2> section headings of some markup, in order.
const sectionHeadings = (markup: string) => [...markup.matchAll(/<h2\b[^>]*>[\s\S]*?<\/h2>/g)].map(([html]) => html);

test("/builder preview shows Summary to Skills on sheet 1 and References on sheet 2", () => {
  const sheets = resumeSheets();
  assert.equal(sheets.length, 2, "the preview should show two sheets");
  assert.deepEqual(sectionHeadings(sheets[0]).map(textOf), ["Summary", "Education", "Experience", "Skills"]);
  assert.deepEqual(sectionHeadings(sheets[1]).map(textOf), ["References"]);
});

test("/builder preview section headings are uppercase Fjalla One in the accent with an accent rule", () => {
  const headings = resumeSheets().flatMap(sectionHeadings);
  assert.equal(headings.length, 5, "the preview should show five section headings");
  for (const heading of headings) {
    const tag = heading.match(/^<h2\b[^>]*>/)?.[0] ?? "";
    for (const utility of ["uppercase", "font-display", "text-resume-accent", "border-b", "border-resume-accent", "break-after-avoid"]) {
      assert.match(tag, new RegExp(`\\b${utility}\\b`), `${textOf(heading)} heading has no ${utility}`);
    }
  }
});

test("/builder preview sheets are A4 with the page footers 1 / 2 and 2 / 2", () => {
  const sheets = resumeSheets();
  assert.equal(sheets.length, 2, "the preview should show two sheets");
  sheets.forEach((sheet, index) => {
    assert.match(sheet, /^<article\b[^>]*\bw-\[210mm\][^>]*\bh-\[297mm\]|^<article\b[^>]*\bh-\[297mm\][^>]*\bw-\[210mm\]/, `sheet ${index + 1} is not A4`);
    const footer = sheet.match(footerPattern);
    assert.ok(footer, `sheet ${index + 1} has no <footer>`);
    assert.equal(textOf(footer[0]), `${index + 1} / 2`);
  });
});

test("/builder preview shows the summary as typed and the education entry", () => {
  const [first] = resumeSheets();
  assert.ok(first, "the preview has no resume sheet");
  const text = textOf(first);
  assert.ok(
    text.includes(
      "Frontend engineer with six years of experience building fast, accessible web apps. Focused on design systems, performance and *mentoring* growing teams.",
    ),
    "the summary is missing or not shown as typed",
  );
  for (const [value, style] of [
    ["University of the Philippines Diliman", "font-bold"],
    ["Quezon City, Philippines", "text-right"],
    ["B.S. Computer Science", "italic"],
    ["Jun 2014 – Apr 2018", "italic"],
  ]) {
    const element = first.match(new RegExp(`<(\\w+)\\b[^>]*>${value}</\\1>`));
    assert.ok(element, `the education entry has no "${value}"`);
    assert.match(element[0], new RegExp(`^<\\w+\\b[^>]*\\b${style}\\b`), `"${value}" is not ${style}`);
  }
});

// The markup of the first sheet's <section> whose heading is `title`.
const resumeSection = (sheet: string, title: string) => {
  const section = [...sheet.matchAll(/<section\b[^>]*>[\s\S]*?<\/section>/g)].find(
    ([html]) => textOf(sectionHeadings(html)[0] ?? "") === title,
  );
  assert.ok(section, `the sheet has no ${title} section`);
  return section[0];
};

test("/builder preview experience entries show company, location, title, dates and bullets as typed", () => {
  const [first] = resumeSheets();
  assert.ok(first, "the preview has no resume sheet");
  const experience = resumeSection(first, "Experience");
  const entries = experience.split(/(?=<div\b[^>]*\bbreak-inside-avoid\b)/).slice(1);
  const expected = [
    ["Northwind Labs", "Manila, Philippines", "Senior Frontend Engineer", "Mar 2022 – Present", [
      "Led the migration of a 40-screen design system to React 19 and TypeScript",
      "Cut dashboard load time by **38%** through code-splitting and image optimisation",
      "Mentored four engineers and introduced weekly accessibility reviews",
    ]],
    ["Brightline Studio", "Remote", "Software Engineer", "Jun 2019 – Feb 2022", [
      "Built a booking platform serving 120,000 monthly customers",
      "Designed a component library adopted by three product teams",
      "Reduced checkout errors by 22% with end-to-end test coverage",
    ]],
    ["Kalye Digital", "Quezon City, Philippines", "Junior Web Developer", "Jul 2018 – May 2019", [
      "Shipped marketing sites for 15 clients using Next.js and a headless CMS",
      "Automated deploys to Netlify, cutting release time from hours to minutes",
    ]],
    ["Freelance", "Manila, Philippines", "Web Developer", "Jan 2017 – Jun 2018", [
      "Built websites for small businesses and student organisations",
      "Handled hosting, domains and maintenance for eight long-term clients",
    ]],
  ] as const;
  assert.equal(entries.length, expected.length, "the Experience section should have four entries");
  entries.forEach((entry, index) => {
    const [company, location, title, dates, bullets] = expected[index];
    const cells = [...entry.matchAll(/<p\b[^>]*>[\s\S]*?<\/p>/g)].map(([html]) => html);
    assert.deepEqual(cells.slice(0, 4).map(textOf), [company, location, title, dates]);
    const [companyCell, locationCell, titleCell, datesCell] = cells;
    assert.match(companyCell, /^<p\b[^>]*\bfont-bold\b/, `${company} is not bold`);
    assert.match(locationCell, /^<p\b[^>]*\btext-right\b/, `${location} is not right-aligned`);
    assert.match(titleCell, /^<p\b[^>]*\bitalic\b/, `${title} is not italic`);
    assert.match(datesCell, /^<p\b[^>]*\bitalic\b/, `${dates} is not italic`);
    assert.match(datesCell, /^<p\b[^>]*\btext-right\b/, `${dates} is not right-aligned`);
    const list = entry.match(/<ul\b[^>]*>[\s\S]*?<\/ul>/);
    assert.ok(list, `${company} has no bullet list`);
    assert.match(list[0], /^<ul\b[^>]*\blist-disc\b/, `${company} bullets have no disc markers`);
    assert.deepEqual([...list[0].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map(([html]) => textOf(html)), bullets);
  });
});

test("/builder preview skills show a bold label and comma-separated items", () => {
  const [first] = resumeSheets();
  assert.ok(first, "the preview has no resume sheet");
  const lines = [...resumeSection(first, "Skills").matchAll(/<p\b[^>]*>[\s\S]*?<\/p>/g)].map(([html]) => html);
  assert.deepEqual(lines.map(textOf), [
    "Languages: TypeScript, JavaScript, Python, SQL",
    "Frameworks: React, Next.js, Node.js, Tailwind CSS",
    "Tools: Git, Docker, Figma, Netlify, AWS",
  ]);
  for (const line of lines) {
    const label = line.match(/<strong\b[^>]*>([^<]*)<\/strong>/);
    assert.ok(label, `${textOf(line)} has no bold label`);
    assert.match(label[1], /^\w+:$/);
    assert.doesNotMatch(line, /\*\*/, "skill labels should be bold, not show ** markers");
  }
});

test("/builder preview references show name, italic title and company, and email · phone", () => {
  const sheets = resumeSheets();
  assert.equal(sheets.length, 2, "the preview should show two sheets");
  const references = resumeSection(sheets[1], "References");
  const entries = references.split(/(?=<div\b[^>]*\bbreak-inside-avoid\b)/).slice(1);
  const expected = [
    ["Maria Santos", "Engineering Manager, Northwind Labs", "maria.santos@northwind.io · +63 917 555 0142"],
    ["David Chen", "CTO, Brightline Studio", "david@brightline.studio · +1 415 555 0199"],
  ];
  assert.equal(entries.length, expected.length, "the References section should have two entries");
  entries.forEach((entry, index) => {
    const lines = [...entry.matchAll(/<p\b[^>]*>[\s\S]*?<\/p>/g)].map(([html]) => html);
    assert.deepEqual(lines.map(textOf), expected[index]);
    assert.match(lines[0], /^<p\b[^>]*\bfont-bold\b/, `${expected[index][0]} is not bold`);
    assert.match(lines[1], /^<p\b[^>]*\bitalic\b/, `${expected[index][1]} is not italic`);
  });
});
