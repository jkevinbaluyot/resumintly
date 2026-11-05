import { test } from "node:test";
import assert from "node:assert/strict";
import { SITE_URL } from "./site-metadata.ts";

test("SITE_URL is a bare https origin", () => {
  const url = new URL(SITE_URL);
  assert.equal(url.protocol, "https:");
  assert.equal(url.origin, SITE_URL);
});

for (const path of ["/", "/privacy", "/builder"]) {
  test(`the canonical path ${path} resolves onto SITE_URL`, () => {
    const canonical = new URL(path, new URL(SITE_URL));
    assert.equal(canonical.origin, SITE_URL);
    assert.equal(canonical.pathname, path);
  });
}
