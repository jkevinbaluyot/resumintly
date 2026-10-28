import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const outDir = join(import.meta.dirname, "..", "out");

// Netlify serves /foo from foo.html (pretty URLs), so each route needs its own HTML file.
const routes = [
  { path: "/", file: "index.html" },
  { path: "/builder", file: "builder.html" },
  { path: "/privacy", file: "privacy.html" },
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

test("/ stays indexable", () => {
  const html = readFileSync(join(outDir, "index.html"), "utf8");
  assert.doesNotMatch(
    html,
    robotsMeta("noindex[^\"]*"),
    "out/index.html has a noindex robots meta",
  );
});
