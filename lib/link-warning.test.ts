import { test } from "node:test";
import assert from "node:assert/strict";
import { LINK_NOT_WEB_ADDRESS, LINK_UNSAVABLE, linkUrlWarning } from "./link-warning.ts";

for (const url of [
  "",
  "   ",
  "github.com/x",
  "  github.com/x  ",
  "https://example.com",
  "HTTP://example.com/p",
  "//example.com",
  "https://example.com:8080/p",
  "mailto:ada@example.com",
  "ada@example.com",
]) {
  test(`linkUrlWarning(${JSON.stringify(url)}) has no warning`, () => {
    assert.equal(linkUrlWarning(url), undefined);
  });
}

for (const url of ["not a url", "github", "https://localhost", "github .com/x", "https://"]) {
  test(`linkUrlWarning(${JSON.stringify(url)}) says it doesn't look like a web address`, () => {
    assert.equal(linkUrlWarning(url), LINK_NOT_WEB_ADDRESS);
  });
}

for (const url of ["javascript:alert(1)", " JavaScript:alert(1)", "java\tscript:alert(1)", "data:text/html,x", "example.com:8080/p"]) {
  test(`linkUrlWarning(${JSON.stringify(url)}) says it can't be saved`, () => {
    assert.equal(linkUrlWarning(url), LINK_UNSAVABLE);
  });
}
