import { test } from "node:test";
import assert from "node:assert/strict";
import { robotsRules, sitemapEntries } from "./crawl-rules.ts";
import { SITE_URL } from "./site-metadata.ts";

test("the sitemap lists exactly / and /privacy, on the configured site URL", () => {
  assert.deepEqual(
    sitemapEntries().map(({ url }) => url),
    [SITE_URL, `${SITE_URL}/privacy`],
  );
});

test("every sitemap URL is absolute", () => {
  for (const { url } of sitemapEntries()) {
    assert.ok(url.startsWith("https://"), `${url} is not an absolute https URL`);
    assert.equal(new URL(url).origin, SITE_URL);
  }
});

test("robots.txt allows every crawler on every path and disallows nothing", () => {
  const rules = [robotsRules().rules].flat();
  assert.deepEqual(rules, [{ userAgent: "*", allow: "/" }]);
  for (const rule of rules) {
    assert.ok(!("disallow" in rule),"robots.txt must not disallow any path, /builder included");
  }
});

test("robots.txt points to the sitemap on the configured site URL", () => {
  assert.equal(robotsRules().sitemap, `${SITE_URL}/sitemap.xml`);
});
