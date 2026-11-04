import { test } from "node:test";
import assert from "node:assert/strict";
import { linkHref, linkText, renderableLinks } from "./header-links.ts";

for (const [url, href] of [
  ["github.com/x", "https://github.com/x"],
  ["  github.com/x  ", "https://github.com/x"],
  ["//example.com/p", "https://example.com/p"],
  ["https://github.com/x", "https://github.com/x"],
  ["HTTP://example.com", "HTTP://example.com"],
  // A web url missing its `//` would resolve against the page, so it gets them
  ["https:a.com/p", "https://a.com/p"],
  ["https:/a.com/p", "https://a.com/p"],
  ["https:\\a.com/p", "https://a.com/p"],
  ["http:a.com", "http://a.com"],
  ["HTTPS:a.com", "HTTPS://a.com"],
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
  [{ url: "https:a.com/p" }, "a.com/p"],
  [{ url: "https:/a.com/p" }, "a.com/p"],
  [{ url: "https:\\a.com/p" }, "a.com/p"],
  [{ url: "  github.com/x  " }, "github.com/x"],
  [{ url: "https://github.com/x", label: "My GitHub" }, "My GitHub"],
  [{ url: "https://github.com/x", label: "  My GitHub  " }, "My GitHub"],
  [{ url: "https://github.com/x", label: "   " }, "github.com/x"],
] as const) {
  test(`linkText(${JSON.stringify(link)}) is ${JSON.stringify(text)}`, () => {
    assert.equal(linkText(link), text);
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
      { id: "7", url: "https:" },
      { id: "8", url: "https:/" },
      { id: "9", url: "https:a.com" },
    ]),
    [
      { id: "1", href: "https://github.com/x", text: "github.com/x" },
      { id: "6", href: "https://example.com", text: "Site" },
      { id: "9", href: "https://a.com", text: "a.com" },
    ],
  );
});
