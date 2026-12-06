import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createExampleResume } from "../lib/example-resume.ts";
import { SITE_URL } from "../lib/site-metadata.ts";

const outDir = join(import.meta.dirname, "..", "out");

// Netlify serves /foo from foo.html (pretty URLs), so each route needs its own HTML file.
const routes = [
  {
    path: "/",
    file: "index.html",
    indexable: true,
    title: "Free Resume Builder — No Sign-Up, No Watermark, ATS-Friendly PDF",
    description: "Build a Harvard-style resume in your browser and export a clean A4 PDF. Free, with no sign-up and no watermark.",
  },
  {
    path: "/builder",
    file: "builder.html",
    indexable: false,
    title: "Resume Builder — Resumintly",
    description: "Fill in a simple form, watch the live A4 preview and export your resume as a PDF. Everything stays in your browser.",
  },
  {
    path: "/privacy",
    file: "privacy.html",
    indexable: true,
    title: "Privacy — Resumintly",
    description: "Your resume data stays in your browser and is never uploaded. No accounts, no analytics and no cookies.",
  },
];

for (const { path, file } of routes) {
  test(`${path} is exported as a static HTML page`, () => {
    const htmlPath = join(outDir, file);
    assert.ok(existsSync(htmlPath), `out/${file} is missing for ${path}`);

    const html = readFileSync(htmlPath, "utf8");
    assert.match(html, /^<!DOCTYPE html>/i);
    assert.match(html, /<html lang="en"/);
  });
}

// The text of every <title> tag. The RSC payload holds no <title> tags.
const titleTags = (html: string) => [...html.matchAll(/<title\b[^>]*>([^<]*)<\/title>/g)].map(([, text]) => text);

// The content of every description meta tag, by attributes in any order. The RSC payload holds no <meta> tags.
const descriptionMetas = (html: string) =>
  (html.match(/<meta\b(?=[^>]*\sname="description")[^>]*>/g) ?? []).map((tag) => tag.match(/\scontent="([^"]*)"/)?.[1]);

for (const { path, file, title, description } of routes) {
  test(`${path} has its own title and description`, () => {
    const html = readFileSync(join(outDir, file), "utf8");
    assert.deepEqual(titleTags(html), [title]);
    assert.deepEqual(descriptionMetas(html), [description]);
  });
}

test("the built pages don't share a title or a description", () => {
  const pages = routes.map(({ file }) => readFileSync(join(outDir, file), "utf8"));
  assert.equal(new Set(pages.flatMap(titleTags)).size, routes.length);
  assert.equal(new Set(pages.flatMap(descriptionMetas)).size, routes.length);
});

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

// Every canonical <link> tag, by attributes in any order. The RSC payload holds no <link> tags.
const canonicalLinks = (html: string) => html.match(/<link\b(?=[^>]*\srel="canonical")[^>]*>/g) ?? [];

for (const { path, file } of routes) {
  test(`${path} has one canonical URL, on the configured site URL`, () => {
    const links = canonicalLinks(readFileSync(join(outDir, file), "utf8"));
    assert.equal(links.length, 1, `out/${file} should have exactly one canonical <link>`);
    const expected = path === "/" ? SITE_URL : `${SITE_URL}${path}`;
    assert.ok(links[0].includes(` href="${expected}"`), `${links[0]} does not point at ${expected}`);
  });
}

test("no file under app/ hard-codes the site URL, so pages can't bypass SITE_URL", () => {
  const appDir = join(import.meta.dirname, "..", "app");
  const files = readdirSync(appDir, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
  assert.ok(files.length > 0, "found no files under app/");
  for (const { parentPath, name } of files) {
    const file = join(parentPath, name);
    assert.ok(!readFileSync(file, "utf8").includes(SITE_URL), `${file} hard-codes ${SITE_URL}`);
  }
});

test("sitemap.xml lists exactly / and /privacy as absolute URLs on the configured site URL", () => {
  const sitemapPath = join(outDir, "sitemap.xml");
  assert.ok(existsSync(sitemapPath), "out/sitemap.xml is missing");
  const locs = [...readFileSync(sitemapPath, "utf8").matchAll(/<loc>([^<]*)<\/loc>/g)].map(([, url]) => url);
  assert.deepEqual(locs, [SITE_URL, `${SITE_URL}/privacy`]);
});

test("robots.txt allows all paths, keeps /builder crawlable and points to the sitemap", () => {
  const robotsPath = join(outDir, "robots.txt");
  assert.ok(existsSync(robotsPath), "out/robots.txt is missing");
  const lines = readFileSync(robotsPath, "utf8").split("\n").map((line) => line.trim());
  assert.ok(lines.includes("User-Agent: *"), "robots.txt has no `User-Agent: *` group");
  assert.ok(lines.includes("Allow: /"), "robots.txt does not allow /");
  assert.deepEqual(lines.filter((line) => /^disallow:/i.test(line)), [], "robots.txt disallows a path");
  assert.deepEqual(lines.filter((line) => /^sitemap:/i.test(line)), [`Sitemap: ${SITE_URL}/sitemap.xml`]);
});

test("the 404 page has no canonical URL", () => {
  const html = readFileSync(join(outDir, "404.html"), "utf8");
  assert.deepEqual(canonicalLinks(html), []);
});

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
    "Resumintly",
    "by kevzz.dev",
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

  // The prerendered HTML can't know whether this browser can save, so it claims nothing.
  assert.doesNotMatch(text, /Saved|Saving|Not saved|Couldn't open|copy is kept/);
  assert.doesNotMatch(header, /lucide-check\b/, "the prerendered header has a saved check icon");
  for (const [label, icon] of [
    ["Import JSON", "arrow-up-to-line"],
    ["Export JSON", "download"],
    ["Export PDF", "file"],
  ]) {
    assert.match(controlLabelled(header, label), new RegExp(`lucide-${icon}\\b`), `${label} has no ${icon} icon`);
  }
  assert.match(controlWith(header, 'aria-label="Delete resume"'), /lucide-trash-2\b/, "Delete has no trash icon");
});

test("/builder header notes next to Export PDF, below the lg breakpoint only, that it works best on desktop", () => {
  const header = builderHeader();
  const exportPdf = controlLabelled(header, "Export PDF");
  const note = header.match(/<p\b[^>]*>Works best on desktop<\/p>/);
  assert.ok(note, "the header has no Works best on desktop note");
  assert.match(note[0], /\blg:hidden\b/, "the note shows on large screens");
  assert.equal(header.indexOf(exportPdf), header.indexOf(note[0]) + note[0].length, "the note is not right before Export PDF");
});

test("/builder header and section rail are hidden in print", () => {
  assert.match(builderHeader(), /^<header\b[^>]*\bprint:hidden\b/);
  assert.match(sectionRail(), /^<nav\b[^>]*\bprint:hidden\b/);
});

test("/builder prints only the resume, in the page's flow rather than the scrolling panes", () => {
  assert.match(builderMain(), /<section\b[^>]*aria-label="Editor" class="[^"]*\bprint:hidden\b/, "the editor pane prints");
  const preview = builderMain().match(/<section\b[^>]*aria-label="Preview" class="([^"]*)"/)?.[1].split(/\s+/) ?? [];
  assert.ok(preview.includes("print:overflow-visible"), "the preview pane clips what it prints");
  assert.ok(preview.includes("print:bg-none"), "the preview pane's dot grid prints");
});

test("/builder prints the unsplit resume with the pages' margins and footer, starting on the first page", () => {
  const chunks = join(outDir, "_next/static/chunks");
  const css = readdirSync(chunks)
    .filter((file) => file.endsWith(".css"))
    .map((file) => readFileSync(join(chunks, file), "utf8"))
    .join("");
  const page = css.match(/@page resume-sheet\{(.*?\})\}/)?.[1] ?? "";
  assert.match(page, /size:A4/, "the sheet's page is not A4");
  assert.match(page, /margin:17mm 19mm 16mm!important/, "the sheet's page doesn't have the resume's margins");
  assert.match(page, /@bottom-center\{content:counter\(page\) " \/ " counter\(pages\)/, "the sheet's page has no footer");
  assert.match(css, /\{page:resume-sheet\}/, "nothing uses the sheet's page");
  // An empty node left in print before the sheet would start a blank first page of another name.
  assert.match(builderMain(), /<div class="[^"]*\bmax-w-full print:hidden"/, "the toolbar's wrapper prints");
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
  assert.match(textOf(header), /^Resumintly$/);
  assert.match(textOf(footer), /^© \d{4} Resumintly GitHub Privacy Report an issue$/);
  assert.ok(html.indexOf(header) < html.indexOf(main), "the header should come before <main>");
  assert.ok(html.indexOf(main) < html.indexOf(footer), "the footer should come after <main>");
});

// The deleted notice is read from sessionStorage after load, so a normal visit to / is
// prerendered with its live region empty; the notice itself is tested in components/landing/.
test("/ prerenders an empty live region for the deleted notice, and no notice", () => {
  const html = pageHtml("index.html");
  const regions = html.match(/<div\b[^>]*\brole="status"[^>]*>[\s\S]*?<\/div>/g) ?? [];
  assert.equal(regions.length, 1, "out/index.html should have exactly one role=\"status\" region");
  assert.match(regions[0], /^<div\b[^>]*>\s*<\/div>$/, "the deleted notice's live region is not empty");
  const header = firstElement("index.html", headerPattern, "<header>", html);
  const main = firstElement("index.html", mainPattern, "<main>", html);
  const at = html.indexOf(regions[0]);
  assert.ok(html.indexOf(header) < at && at < html.indexOf(main), "the live region is not between the header and <main>");
  assert.doesNotMatch(textOf(html), /resume was deleted/i, "out/index.html shows the deleted notice");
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

test("/ hero puts the import error on its own row under the buttons", () => {
  const main = homeMain();
  const alert = main.match(/<p\b[^>]*\brole="alert"[^>]*>/);
  assert.ok(alert, "<main> in out/index.html has no import error region");
  assert.match(alert[0], /\bsm:basis-full\b/, "the import error does not take a full row");
  const row = main.slice(0, alert.index).match(/<div class="([^"]*)">(?![\s\S]*<div class=)/);
  assert.ok(row, "the import error is not inside the button row");
  assert.match(row[1], /\bsm:flex-row\b/, "the import error is not in the button row");
  assert.match(row[1], /\bsm:flex-wrap\b/, "the button row does not wrap, so the error sits beside the buttons");
});

test("/ hero is centred", () => {
  assert.match(homeMain(), /^<main\b[^>]*\bitems-center\b/, "<main> does not centre the hero");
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

test("/ hero keeps its markup with the import wired: hidden file input and an empty alert", () => {
  const main = homeMain();
  const create = main.indexOf(controlLabelled(main, "Create new resume"));
  const button = main.indexOf(controlLabelled(main, "Import JSON"));
  const input = main.match(/<input\b[^>]*\btype="file"[^>]*>/);
  assert.ok(input, "the hero has no file input");
  assert.match(input[0], /aria-label="Import JSON file"/, "the file input has no label");
  assert.match(input[0], /\bclass="[^"]*\bhidden\b/, "the file input is not hidden");
  const alert = main.match(/<p\b[^>]*\brole="alert"[^>]*>[\s\S]*?<\/p>/);
  assert.ok(alert, "the hero has no error alert region");
  assert.match(alert[0], /^<p\b[^>]*>\s*<\/p>$/, "the import error region is not empty in the prerender");
  assert.ok(create < button && button < main.indexOf(input[0]) && main.indexOf(input[0]) < main.indexOf(alert[0]), "hero controls are out of order");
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

// The copy of some markup as a reader sees it: tags removed, the entities React writes decoded.
const copyOf = (markup: string) =>
  markup
    .replace(/<[^>]+>/g, "")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

// Each <h2> below the hero, in page order, with a line that shows its copy is in the static HTML.
const landingSections: { heading: string; copy: string[] }[] = [
  { heading: "A free resume builder that's actually free", copy: [] },
  { heading: "No account needed", copy: ["No email, no password"] },
  { heading: "Free PDF download", copy: ["No watermark"] },
  { heading: "ATS-friendly by default", copy: ["Applicant tracking systems can read every word."] },
  { heading: "Your resume stays on your device", copy: ["Nothing is uploaded"] },
];

// Each <h2> in <main> with the markup that follows it, up to the next <h2>.
const homeSections = () =>
  homeMain()
    .split(/(?=<h2\b)/)
    .slice(1)
    .map((markup) => ({
      heading: copyOf(markup.match(/<h2\b[^>]*>[\s\S]*?<\/h2>/)?.[0] ?? ""),
      markup,
    }));

const homeSection = (heading: string) => {
  const section = homeSections().find((candidate) => candidate.heading === heading);
  assert.ok(section, `<main> in out/index.html has no <h2> "${heading}"`);
  return section.markup;
};

test("/ has an <h2> for each section below the hero, in order", () => {
  assert.deepEqual(
    homeSections().map(({ heading }) => heading),
    landingSections.map(({ heading }) => heading),
  );
  const main = homeMain();
  const hero = main.indexOf("Your resume is saved in this browser only");
  assert.notEqual(hero, -1, "<main> has no hero");
  assert.ok(hero < main.indexOf("<h2"), "the sections should come after the hero");
  for (const heading of main.match(/<h2\b[^>]*>/g) ?? []) {
    assert.match(heading, /\bfont-display\b/, `${heading} is not in the display font`);
  }
});

test("/ headings run h1, then an h2 per section", () => {
  const headings = [...homeMain().matchAll(/<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1>/g)].map(
    // The hero's heading breaks its line with a <br>, which copyOf would close up.
    ([, level, markup]) => `${level} ${copyOf(markup.replace(/<br\b[^>]*>/g, " "))}`,
  );
  assert.deepEqual(headings, [
    "h1 Harvard-style resume, ready to print.",
    ...landingSections.map(({ heading }) => `h2 ${heading}`),
  ]);
});

for (const { heading, copy } of landingSections) {
  test(`/ "${heading}" shows its copy in the static HTML`, () => {
    const text = copyOf(homeSection(heading));
    for (const phrase of copy) {
      assert.ok(text.includes(phrase), `"${phrase}" is missing under "${heading}": ${text}`);
    }
  });
}

test("/ privacy section opens with the private-by-design line and links to /privacy", () => {
  const section = homeSection("Your resume stays on your device");
  assert.match(
    copyOf(section.replace(/^<h2\b[^>]*>[\s\S]*?<\/h2>/, "")),
    /^Your resume is saved in your own browser\./,
    "the section should open with the private-by-design line",
  );
  assert.match(controlLabelled(section, "Read the privacy policy"), linkTo("/privacy"));
});

test("/ leaves out the draft's sections that aren't in scope, and its placeholder", () => {
  const text = copyOf(homeMain());
  for (const left of [
    "No sign-up. No watermark. No catch.",
    "Your resume in three steps",
    "Ready to build your resume?",
    "The Harvard resume template",
    "Frequently asked questions",
    "{{App Name}}",
  ]) {
    assert.ok(!text.includes(left), `<main> should not show "${left}"`);
  }
});

test("/ keeps the hero centred in the first viewport, and the sections as wide as their cap", () => {
  const main = homeMain();
  const wrapper = main.match(/<div\b[^>]*>/)?.[0] ?? "";
  assert.match(wrapper, /\bmin-h-\[calc\(100svh-/, "the hero's wrapper doesn't fill the first viewport");
  assert.match(wrapper, /\bjustify-center\b/, "the hero is not centred in its wrapper");
  // <main> centres its children, so without w-full the sections would shrink to their content.
  const sections = main.slice(0, main.indexOf("<h2")).match(/<[a-z]+\b[^>]*>(?![\s\S]*<[a-z]+\b)/)?.[0] ?? "";
  assert.match(sections, /\bw-full\b/, "the sections' wrapper is not full width");
  assert.match(sections, /\bmax-w-/, "the sections' wrapper has no maximum width");
});

// The Preview pane's markup, from its opening tag to the end of <main>.
const builderPreview = () => {
  const main = builderMain();
  const start = main.search(tagWith("section", 'aria-label="Preview"'));
  assert.ok(start >= 0, "<main> has no Preview pane");
  return main.slice(start);
};

// The preview toolbar's markup, up to the zoom wrapper that holds the sheet.
const previewToolbar = () => {
  const preview = builderPreview();
  const opening = tagWith("div", 'aria-label="Preview controls"').source;
  const toolbar = preview.match(new RegExp(`${opening}[\\s\\S]*?(?=<div\\b[^>]*\\[zoom:)`));
  assert.ok(toolbar, "the preview has no toolbar above the zoomed sheet");
  return toolbar[0];
};

test("/builder preview toolbar shows the chip, then Page 1 of 1 until the pages are split, −, 76%, +", () => {
  const toolbar = previewToolbar();
  // "Zoom" is screen-reader only, so the live region is announced as "Zoom 76%".
  assert.equal(textOf(toolbar), "Read-only preview · A4 Page 1 of 1 Zoom 76%");
  assert.match(toolbar, /lucide-eye\b/, "the chip has no eye icon");
  const buttons = [...toolbar.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)].map(([html]) => html);
  assert.equal(buttons.length, 2, "the toolbar should have two buttons");
  const [zoomOut, zoomIn] = buttons;
  assert.match(zoomOut, /aria-label="Zoom out"/);
  assert.match(zoomOut, /lucide-minus\b/);
  assert.match(zoomIn, /aria-label="Zoom in"/);
  assert.match(zoomIn, /lucide-plus\b/);
  // React splits the counter's text with <!-- --> markers, so find its <p> rather than the text.
  const counter = toolbar.search(/<p\b[^>]*>Page\b/);
  assert.ok(counter >= 0, "the toolbar has no page counter");
  const at = (part: string) => toolbar.indexOf(part);
  assert.ok(counter < at(zoomOut) && at(zoomOut) < at("76%") && at("76%") < at(zoomIn), "the counter and zoom are out of order");
});

test("/builder preview toolbar is hidden in print, and the sheet prints at full size", () => {
  assert.match(previewToolbar(), /^<div\b[^>]*\bprint:hidden\b/);
  const sheet = builderPreview().match(tagWith("div", 'class="[^"]*\\[zoom:'));
  assert.ok(sheet, "the sheet has no zoom wrapper");
  const classes = sheet[0].match(/\bclass="([^"]*)"/)?.[1].split(/\s+/) ?? [];
  assert.ok(classes.includes("[zoom:var(--preview-zoom)]"), "the sheet is not scaled by the zoom");
  assert.ok(classes.includes("print:[zoom:1]"), "the sheet does not print at full size");
});

// The preview pane's wrapper, which holds the toolbar and the sheet.
const previewWrapper = () => builderPreview().match(/<section\b[^>]*>\s*<div\b[^>]*>/)?.[0] ?? "";

test("/builder sheet and toolbar are scaled by the toolbar's zoom, 76%", () => {
  assert.match(previewWrapper(), /\bstyle="--preview-zoom:0\.76"/, "the preview's zoom is not the toolbar's 76%");
  assert.ok(builderPreview().match(tagWith("div", 'class="[^"]*\\[zoom:var\\(--preview-zoom\\)\\]')), "the sheet has no zoom wrapper");
});

// Plain centring pushes a sheet wider than the pane off its left edge, out of scroll reach.
test("/builder preview centres the sheet safely, so a wide sheet can be scrolled to", () => {
  const wrapper = previewWrapper();
  assert.match(wrapper, /\bitems-center-safe\b/, "the preview wrapper is not safely centred");
  assert.doesNotMatch(wrapper, /\b(?:items|justify)-center(?![-\w])/);
});

// A toolbar as wide as an overflowing sheet would push the zoom controls out of the pane.
test("/builder toolbar is as wide as the zoomed sheet, but no wider than the pane", () => {
  const preview = builderPreview();
  const toolbarAt = preview.search(tagWith("div", 'aria-label="Preview controls"'));
  const wrapper = [...preview.slice(0, toolbarAt).matchAll(/<div\b[^>]*>/g)].at(-1)?.[0] ?? "";
  const classes = wrapper.match(/\bclass="([^"]*)"/)?.[1].split(/\s+/) ?? [];
  assert.ok(classes.includes("w-[calc(210mm*var(--preview-zoom))]"), "the toolbar is not as wide as the sheet");
  assert.ok(classes.includes("max-w-full"), "the toolbar can grow wider than the pane");
  const toolbar = preview.match(tagWith("div", 'aria-label="Preview controls"'))?.[0] ?? "";
  assert.match(toolbar, /\bflex-wrap\b/, "the toolbar can't wrap on a narrow sheet");
});

// The saved resume is read from localStorage after load, so the prerendered preview is a
// blank placeholder; the template's content and styles are tested in components/harvard-template/.
test("/builder preview prerenders a blank A4 placeholder, not the resume", () => {
  const preview = builderPreview();
  const placeholder = preview.match(tagWith("div", 'aria-label="Loading resume preview"'));
  assert.ok(placeholder, "the preview has no loading placeholder");
  assert.match(placeholder[0], /\brole="status"/, "the placeholder has no role, so its label is not announced");
  assert.match(placeholder[0], /\baria-busy="true"/, "the placeholder is not marked busy");
  for (const utility of ["w-\\[210mm\\]", "h-\\[297mm\\]", "bg-paper"]) {
    assert.match(placeholder[0], new RegExp(`class="[^"]*${utility}`), `the placeholder has no ${utility}`);
  }
  assert.doesNotMatch(preview, /<article\b|<h1\b|<h2\b|--resume-accent/, "the preview prerenders resume markup");
});

// The store starts from the example resume until localStorage loads, so nothing in the
// prerendered page may show it. Location is skipped: experience entries share it.
test("/builder prerenders no example header values", () => {
  const html = readFileSync(join(outDir, "builder.html"), "utf8");
  const { fullName, email, phone, links } = createExampleResume().header;
  for (const value of [fullName, email, phone, ...links.map(({ url }) => url)]) {
    assert.ok(!html.includes(value), `out/builder.html contains the example "${value}"`);
  }
});
