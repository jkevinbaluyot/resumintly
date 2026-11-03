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

for (const input of ["", "**Led", "Led**", "*team", "team*", "**a*", "*a**", "*", "**", "***", "****", "* *", "** **"]) {
  test(`${JSON.stringify(input)} stays as typed and adds no elements`, async () => {
    const { container, unmount } = await renderInlineMarkdown(input);
    assert.equal(container.textContent, input);
    assert.equal(container.children.length, 0);
    await unmount();
  });
}

for (const [input, shown, bold, italic] of [
  ["**a *b**", "a *b", ["a *b"], []],
  ["*a **b*", "a **b", [], ["a **b"]],
  ["**a** *b", "a *b", ["a"], []],
  ["*a* **b", "a **b", [], ["a"]],
  ["**a *b* c", "**a b c", [], ["b"]],
  ["*a **b** c", "*a b c", ["b"], []],
] as const) {
  test(`${JSON.stringify(input)} keeps its unclosed marker as text`, async () => {
    const { container, unmount } = await renderInlineMarkdown(input);
    assert.equal(container.textContent, shown);
    assert.deepEqual([...container.querySelectorAll("strong")].map((element) => element.textContent), bold);
    assert.deepEqual([...container.querySelectorAll("em")].map((element) => element.textContent), italic);
    await unmount();
  });
}

test("markup inside a marker is shown as text", async () => {
  const { container, unmount } = await renderInlineMarkdown("**<img src=x>**");
  assert.equal(textOf(container.querySelector("strong")), "<img src=x>");
  assert.equal(container.querySelector("img"), null);
  await unmount();
});

test("[site](https://a.com) shows site as a link to https://a.com in a new tab", async () => {
  const { container, unmount } = await renderInlineMarkdown("[site](https://a.com)");
  assert.equal(textOf(container), "site");
  const links = [...container.querySelectorAll("a")];
  assert.equal(links.length, 1);
  assert.equal(textOf(links[0]), "site");
  assert.equal(links[0].getAttribute("href"), "https://a.com");
  assert.equal(links[0].getAttribute("target"), "_blank");
  assert.equal(links[0].getAttribute("rel"), "noopener noreferrer");
  assert.match(links[0].className, /(^|\s)underline(\s|$)/, "the link has no underline");
  await unmount();
});

test("a link keeps the text around it", async () => {
  const { container, unmount } = await renderInlineMarkdown("see [site](https://a.com) now");
  assert.equal(textOf(container), "see site now");
  assert.equal(textOf(container.querySelector("a")), "site");
  await unmount();
});

test("a link inside bold or italic stays inside it", async () => {
  const { container, unmount } = await renderInlineMarkdown("**[a](https://a.com)** *[b](https://b.com)*");
  assert.equal(textOf(container.querySelector("strong a")), "a");
  assert.equal(textOf(container.querySelector("em a")), "b");
  await unmount();
});

test("bold or italic inside a link stays inside it", async () => {
  const { container, unmount } = await renderInlineMarkdown("[**a**](https://a.com) [*b*](https://b.com)");
  assert.equal(textOf(container.querySelector("a strong")), "a");
  assert.equal(textOf(container.querySelector("a em")), "b");
  await unmount();
});

test("a link inside a link makes no nested link", async () => {
  const { container, unmount } = await renderInlineMarkdown("[a [b](https://b.com) c](https://a.com)");
  assert.equal(container.querySelector("a a"), null);
  assert.deepEqual([...container.querySelectorAll("a")].map(textOf), ["b"]);
  assert.equal(container.textContent, "[a b c](https://a.com)");
  await unmount();
});

test("markers inside a url stay in the href", async () => {
  const { container, unmount } = await renderInlineMarkdown("[x](https://a.com/*a*)");
  assert.equal(container.querySelector("a")?.getAttribute("href"), "https://a.com/*a*");
  assert.equal(container.querySelector("em"), null);
  await unmount();
});

for (const input of ['[x](https://a.com "title")', "[](https://a.com)", "[x]()", "[x](https://)", "[x](github.com)", "[x](https://a.com", "[x]"]) {
  test(`${JSON.stringify(input)} stays as typed and adds no elements`, async () => {
    const { container, unmount } = await renderInlineMarkdown(input);
    assert.equal(container.textContent, input);
    assert.equal(container.children.length, 0);
    await unmount();
  });
}

for (const input of [
  "<script>",
  "<script>alert(1)</script>",
  "<img src=x onerror=alert(1)>",
  "<b>x</b>",
  "&lt;b&gt;",
  "[x](javascript:alert(1))",
  "[x](JaVaScRiPt:alert(1))",
  "[x]( javascript:alert(1))",
  "[x](java\tscript:alert(1))",
  "[x](java\nscript:alert(1))",
  "[x](\u0001javascript:alert(1))",
  "[x](data:text/html,x)",
  "[x](data:text/html,<script>alert(1)</script>)",
  "[x](vbscript:x)",
  "[x](vbscript:msgbox(1))",
  "[x](file:///etc/passwd)",
  "[x](//evil.com)",
  "[x](/relative)",
  "[x](#a)",
  "[x](github.com)",
  "[x](javascript&colon;alert(1))",
  "[x](javascript:*a*)",
  "[**x**](javascript:y)",
  "[*x*](github.com)",
  "[**x**](https://)",
  '[**x**](https://a.com "title")',
]) {
  test(`${JSON.stringify(input)} shows as typed, with no script, link or other element`, async () => {
    const { container, unmount } = await renderInlineMarkdown(input);
    assert.equal(container.textContent, input);
    assert.equal(container.querySelector("script"), null);
    assert.equal(container.querySelector("a"), null);
    assert.equal(container.children.length, 0);
    await unmount();
  });
}

test("**<script>** is bold around the text of the tag, with no script element", async () => {
  const { container, unmount } = await renderInlineMarkdown("**<script>**");
  assert.equal(container.textContent, "<script>");
  assert.equal(container.querySelector("strong")?.textContent, "<script>");
  assert.equal(container.querySelector("script"), null);
  await unmount();
});

test("**[x](javascript:y)** is bold around the source of the link, with no link", async () => {
  const { container, unmount } = await renderInlineMarkdown("**[x](javascript:y)**");
  assert.equal(container.textContent, "[x](javascript:y)");
  assert.equal(container.querySelector("strong")?.textContent, "[x](javascript:y)");
  assert.equal(container.querySelector("a"), null);
  await unmount();
});

test("text around a rejected link still shows bold and italic", async () => {
  const { container, unmount } = await renderInlineMarkdown("**a** [x](javascript:y) *b*");
  assert.equal(container.textContent, "a [x](javascript:y) b");
  assert.equal(container.querySelector("strong")?.textContent, "a");
  assert.equal(container.querySelector("em")?.textContent, "b");
  assert.equal(container.querySelector("a"), null);
  await unmount();
});

test("[<script>](https://a.com) links the text of the tag, with no script element", async () => {
  const { container, unmount } = await renderInlineMarkdown("[<script>](https://a.com)");
  assert.equal(container.querySelector("a")?.textContent, "<script>");
  assert.equal(container.querySelector("script"), null);
  await unmount();
});

test("the rendered elements have no style attribute", async () => {
  const { container, unmount } = await renderInlineMarkdown("**Led** a *team* and [site](https://a.com)");
  assert.equal(container.querySelector("[style]"), null);
  await unmount();
});
