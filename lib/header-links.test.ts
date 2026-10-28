import { test } from "node:test";
import assert from "node:assert/strict";
import { linkHref } from "./header-links.ts";

for (const [url, href] of [
  ["github.com/x", "https://github.com/x"],
  ["  github.com/x  ", "https://github.com/x"],
  ["//example.com/p", "https://example.com/p"],
  ["https://github.com/x", "https://github.com/x"],
  ["HTTP://example.com", "HTTP://example.com"],
  ["mailto:ada@example.com", "mailto:ada@example.com"],
] as const) {
  test(`linkHref(${JSON.stringify(url)}) is ${JSON.stringify(href)}`, () => {
    assert.equal(linkHref(url), href);
  });
}

for (const url of ["", "   ", "javascript:alert(1)", " JavaScript:alert(1)", "java\tscript:alert(1)", "data:text/html,x"]) {
  test(`linkHref(${JSON.stringify(url)}) has no href`, () => {
    assert.equal(linkHref(url), undefined);
  });
}
