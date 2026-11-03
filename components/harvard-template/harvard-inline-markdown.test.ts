import { after, test } from "node:test";
import assert from "node:assert/strict";
import { closeDom, renderInlineMarkdown, textOf } from "./harvard-test-dom.ts";

after(closeDom);

test("**Led** a *team* shows Led in bold and team in italic", async () => {
  const { container, unmount } = await renderInlineMarkdown("**Led** a *team*");
  assert.equal(textOf(container), "Led a team");
  const bold = [...container.querySelectorAll("strong")];
  assert.deepEqual(bold.map(textOf), ["Led"]);
  assert.match(bold[0].className, /(^|\s)font-bold(\s|$)/, "the bold text has no font-bold");
  assert.deepEqual([...container.querySelectorAll("em")].map(textOf), ["team"]);
  await unmount();
});

test("***x*** shows x in bold and italic", async () => {
  const { container, unmount } = await renderInlineMarkdown("***x***");
  assert.equal(textOf(container), "x");
  assert.equal(textOf(container.querySelector("strong em")), "x");
  await unmount();
});

test("bold and italic nest inside each other", async () => {
  const { container, unmount } = await renderInlineMarkdown("**bold *both*** and *italic **both***");
  assert.equal(textOf(container), "bold both and italic both");
  assert.deepEqual([...container.querySelectorAll("strong em")].map(textOf), ["both"]);
  assert.deepEqual([...container.querySelectorAll("em strong")].map(textOf), ["both"]);
  await unmount();
});

test("spaced asterisks stay as typed and add no elements", async () => {
  const { container, unmount } = await renderInlineMarkdown("2 * 3 * 4");
  assert.equal(container.textContent, "2 * 3 * 4");
  assert.equal(container.children.length, 0);
  await unmount();
});

test("markup inside a marker is shown as text", async () => {
  const { container, unmount } = await renderInlineMarkdown("**<img src=x>**");
  assert.equal(textOf(container.querySelector("strong")), "<img src=x>");
  assert.equal(container.querySelector("img"), null);
  await unmount();
});

test("the rendered elements have no style attribute", async () => {
  const { container, unmount } = await renderInlineMarkdown("**Led** a *team*");
  assert.equal(container.querySelector("[style]"), null);
  await unmount();
});
