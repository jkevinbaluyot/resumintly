import { after, test } from "node:test";
import assert from "node:assert/strict";
import { harvardResumeFixture } from "../../lib/harvard-fixture.ts";
import type { Resume } from "../../lib/resume-schema.ts";
import { closeDom, renderTemplate, textOf } from "./harvard-test-dom.ts";

after(closeDom);

// The fixture with its header links replaced.
const withLinks = (links: Resume["header"]["links"]): Resume => ({
  ...harvardResumeFixture,
  header: { ...harvardResumeFixture.header, links },
});

// The fixture with some header fields replaced.
const withHeader = (header: Partial<Resume["header"]>): Resume => ({
  ...harvardResumeFixture,
  header: { ...harvardResumeFixture.header, ...header },
});

// The text of the contact line, the first <p> in the header.
const contactLine = (container: HTMLElement) => textOf(container.querySelector("header p")!);

// The links in the rendered header, as their text and href.
const headerLinks = (container: HTMLElement) =>
  [...container.querySelectorAll("header a")].map((link) => ({
    text: textOf(link),
    href: link.getAttribute("href"),
  }));

test("a link shows without https:// and links to the full url", async () => {
  const { container, unmount } = await renderTemplate(withLinks([{ id: "l1", url: "https://github.com/x" }]));
  assert.deepEqual(headerLinks(container), [{ text: "github.com/x", href: "https://github.com/x" }]);
  await unmount();
});

test("a link with a label shows the label", async () => {
  const { container, unmount } = await renderTemplate(
    withLinks([{ id: "l1", label: "My GitHub", url: "https://github.com/x" }]),
  );
  assert.deepEqual(headerLinks(container), [{ text: "My GitHub", href: "https://github.com/x" }]);
  await unmount();
});

test("a link stored without a scheme links to https:// and stays as typed", async () => {
  const resume = withLinks([{ id: "l1", url: "github.com/x" }]);
  const { container, unmount } = await renderTemplate(resume);
  assert.deepEqual(headerLinks(container), [{ text: "github.com/x", href: "https://github.com/x" }]);
  assert.deepEqual(resume.header.links, [{ id: "l1", url: "github.com/x" }]);
  await unmount();
});

test("links stay on one line, separated by a middle dot", async () => {
  const { container, unmount } = await renderTemplate(
    withLinks([
      { id: "l1", url: "https://github.com/x" },
      { id: "l2", label: "Site", url: "example.com" },
    ]),
  );
  const lines = [...container.querySelectorAll("header p")].map(textOf);
  assert.equal(lines.at(-1), "github.com/x · Site");
  await unmount();
});

for (const phone of ["", "   "]) {
  test(`a phone of ${JSON.stringify(phone)} leaves no extra separator`, async () => {
    const { container, unmount } = await renderTemplate(
      withHeader({ email: "ada@example.com", phone, location: "London" }),
    );
    const line = contactLine(container);
    assert.equal(line, "ada@example.com · London");
    assert.equal(line.split("·").length - 1, 1);
    await unmount();
  });
}

test("a link with a blank url is skipped without a stray separator", async () => {
  const { container, unmount } = await renderTemplate(
    withLinks([
      { id: "l1", url: "https://github.com/x" },
      { id: "l2", label: "Empty", url: "   " },
      { id: "l3", label: "Site", url: "example.com" },
    ]),
  );
  assert.deepEqual(headerLinks(container), [
    { text: "github.com/x", href: "https://github.com/x" },
    { text: "Site", href: "https://example.com" },
  ]);
  const lines = [...container.querySelectorAll("header p")].map(textOf);
  assert.equal(lines.at(-1), "github.com/x · Site");
  await unmount();
});

test("the links line is omitted when every link url is blank", async () => {
  const { container, unmount } = await renderTemplate(withLinks([{ id: "l1", label: "Empty", url: "" }]));
  assert.equal(container.querySelectorAll("header p").length, 1);
  assert.equal(container.querySelectorAll("header a").length, 0);
  await unmount();
});

test("an email address typed as a link links to mailto:", async () => {
  const { container, unmount } = await renderTemplate(withLinks([{ id: "l1", url: "ada@example.com" }]));
  assert.deepEqual(headerLinks(container), [{ text: "ada@example.com", href: "mailto:ada@example.com" }]);
  await unmount();
});

test("links open in a new tab, so the builder stays open", async () => {
  const { container, unmount } = await renderTemplate(withLinks([{ id: "l1", url: "https://github.com/x" }]));
  const links = [...container.querySelectorAll("header a")];
  assert.equal(links.length, 1);
  for (const link of links) {
    assert.equal(link.getAttribute("target"), "_blank");
    assert.equal(link.getAttribute("rel"), "noopener noreferrer");
  }
  await unmount();
});

for (const url of ["https://", "mailto:", "javascript:alert(1)"]) {
  test(`a link with the url ${JSON.stringify(url)} is skipped without a stray separator`, async () => {
    const { container, unmount } = await renderTemplate(
      withLinks([
        { id: "l1", url: "https://github.com/x" },
        { id: "l2", url },
        { id: "l3", label: "Site", url: "example.com" },
      ]),
    );
    assert.deepEqual(headerLinks(container), [
      { text: "github.com/x", href: "https://github.com/x" },
      { text: "Site", href: "https://example.com" },
    ]);
    const lines = [...container.querySelectorAll("header p")].map(textOf);
    assert.equal(lines.at(-1), "github.com/x · Site");
    await unmount();
  });
}
