import { test } from "node:test";
import assert from "node:assert/strict";
import { joinPresent, linkHref, linkText, renderableLinks } from "./header-links.ts";

for (const [url, href] of [
  ["github.com/x", "https://github.com/x"],
  ["  github.com/x  ", "https://github.com/x"],
  ["//example.com/p", "https://example.com/p"],
  ["https://github.com/x", "https://github.com/x"],
  ["HTTP://example.com", "HTTP://example.com"],
  ["mailto:ada@example.com", "mailto:ada@example.com"],
  ["ada@example.com", "mailto:ada@example.com"],
  [" ada.l+cv@example.co.uk ", "mailto:ada.l+cv@example.co.uk"],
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

for (const [link, text] of [
  [{ url: "https://github.com/x" }, "github.com/x"],
  [{ url: "http://example.com/" }, "example.com"],
  [{ url: "HTTPS://Example.com/p/" }, "Example.com/p"],
  [{ url: "mailto:ada@example.com" }, "ada@example.com"],
  [{ url: "//example.com/p" }, "example.com/p"],
  [{ url: "  github.com/x  " }, "github.com/x"],
  [{ url: "https://github.com/x", label: "My GitHub" }, "My GitHub"],
  [{ url: "https://github.com/x", label: "  My GitHub  " }, "My GitHub"],
  [{ url: "https://github.com/x", label: "   " }, "github.com/x"],
] as const) {
  test(`linkText(${JSON.stringify(link)}) is ${JSON.stringify(text)}`, () => {
    assert.equal(linkText(link), text);
  });
}

for (const [values, joined] of [
  [["ada@example.com", "555-0100", "London"], "ada@example.com · 555-0100 · London"],
  [["ada@example.com", "", "London"], "ada@example.com · London"],
  [["ada@example.com", "   ", "London"], "ada@example.com · London"],
  [[" ada@example.com ", "555-0100", " London "], "ada@example.com · 555-0100 · London"],
  [["", "555-0100", "London"], "555-0100 · London"],
  [["ada@example.com", "555-0100", ""], "ada@example.com · 555-0100"],
  [["", " ", ""], ""],
  [[], ""],
] as const) {
  test(`joinPresent(${JSON.stringify(values)}) is ${JSON.stringify(joined)}`, () => {
    assert.equal(joinPresent(values), joined);
  });
}

test("renderableLinks keeps links with an href and text, in order", () => {
  assert.deepEqual(
    renderableLinks([
      { id: "1", url: "github.com/x" },
      { id: "2", url: "   " },
      { id: "3", url: "https://" },
      { id: "4", url: "mailto:" },
      { id: "5", url: "javascript:alert(1)" },
      { id: "6", url: "https://example.com", label: "Site" },
    ]),
    [
      { id: "1", href: "https://github.com/x", text: "github.com/x" },
      { id: "6", href: "https://example.com", text: "Site" },
    ],
  );
});

test("joinPresent takes a custom separator", () => {
  assert.equal(joinPresent(["a", " ", "b"], " | "), "a | b");
});
