import { test } from "node:test";
import assert from "node:assert/strict";
import { sitemapEntries } from "./crawl-rules.ts";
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
