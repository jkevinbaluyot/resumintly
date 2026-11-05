import { test } from "node:test";
import assert from "node:assert/strict";
import { PAGE_COPY, SITE_URL } from "./site-metadata.ts";

test("SITE_URL is a bare https origin", () => {
  const url = new URL(SITE_URL);
  assert.equal(url.protocol, "https:");
  assert.equal(url.origin, SITE_URL);
});

// The one place the required host is repeated: a deliberate host change updates SITE_URL and this.
test("SITE_URL is the required host", () => {
  assert.equal(SITE_URL, "https://resumintly.kevzz.dev");
});

test("each page has a title and a description", () => {
  assert.deepEqual(Object.keys(PAGE_COPY).sort(), ["/", "/builder", "/privacy"]);
  for (const { title, description } of Object.values(PAGE_COPY)) {
    assert.ok(title.trim());
    assert.ok(description.trim());
  }
});

test("no two pages share a title", () => {
  const titles = Object.values(PAGE_COPY).map(({ title }) => title);
  assert.equal(new Set(titles).size, titles.length);
});

test("no two pages share a description", () => {
  const descriptions = Object.values(PAGE_COPY).map(({ description }) => description);
  assert.equal(new Set(descriptions).size, descriptions.length);
});
