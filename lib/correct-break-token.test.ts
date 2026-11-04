import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import type { BreakToken } from "pagedjs";
import { correctBreakToken } from "./correct-break-token.ts";

// Paged.js's own class, as `equals` is part of what's corrected. Loaded by path, as in the preview's
// teardown test: the package's entry needs a browser.
const { default: PagedBreakToken } = (await import(join(import.meta.dirname, "../node_modules/pagedjs/src/chunker/breaktoken.js"))) as {
  default: new (node: Node, offset?: number) => BreakToken;
};
const token = (node: Node, offset?: number) => new PagedBreakToken(node, offset);

// correctBreakToken only reads nodes and a range, so a document is all it needs.
const { document } = new JSDOM("<!doctype html><html><body></body></html>").window;

const SOURCE_TEXT = "abcabcabcabcabcabc";

// The source's text, and a page resuming in it at `offset`, as Paged.js renders one: its elements
// rebuilt, with the source's text from `offset` on first in them, and `after` following.
const resumedPage = (offset: number, after = "") => {
  const source = document.createElement("p");
  source.textContent = SOURCE_TEXT;
  const sourceText = source.firstChild;
  assert.ok(sourceText);
  const page = document.createElement("p");
  page.innerHTML = `${SOURCE_TEXT.substring(offset)}${after}`;
  return { sourceText, page };
};

// The overflow Paged.js finds: from `offset` in `node` to the end of `page`.
const overflowAt = (page: Element, node: Node, offset: number) => {
  const range = document.createRange();
  range.setStart(node, offset);
  range.setEndAfter(page.lastChild ?? page);
  return range;
};

// The overflow Paged.js finds when `node` starts past the page: all of it, to the end of `page`.
const overflowBefore = (page: Element, node: Node) => {
  const range = document.createRange();
  range.selectNode(node);
  range.setEndAfter(page.lastChild ?? page);
  return range;
};

test("a break in the text a page resumed in is counted from where the page resumed", () => {
  const { sourceText, page } = resumedPage(4);
  const firstText = page.firstChild;
  assert.ok(firstText);
  const breakToken = token(sourceText, 3);

  correctBreakToken(breakToken, overflowAt(page, firstText, 3), token(sourceText, 4));

  assert.equal(breakToken.node, sourceText);
  assert.equal(breakToken.offset, 7);
});

test("a break on a first page, whose start has no offset, is its place in the text", () => {
  const { sourceText, page } = resumedPage(0);
  const firstText = page.firstChild;
  assert.ok(firstText);
  const breakToken = token(sourceText, 3);

  correctBreakToken(breakToken, overflowAt(page, firstText, 3), token(sourceText));

  assert.equal(breakToken.offset, 3);
});

test("a break in another text of the same element doesn't get the resumed text's offset", () => {
  const { sourceText, page } = resumedPage(4, "<br>abc");
  const laterText = page.lastChild;
  assert.ok(laterText);
  // Paged.js takes the later text for the first one, whose text includes it.
  const breakToken = token(sourceText, 2);

  correctBreakToken(breakToken, overflowAt(page, laterText, 2), token(sourceText, 4));

  assert.equal(breakToken.offset, 2);
});

test("a break in a different source text is left alone", () => {
  const { sourceText, page } = resumedPage(4);
  const firstText = page.firstChild;
  assert.ok(firstText);
  const breakToken = token(document.createTextNode("abc"), 2);

  correctBreakToken(breakToken, overflowAt(page, firstText, 2), token(sourceText, 4));

  assert.equal(breakToken.offset, 2);
});

test("a break between elements is left alone", () => {
  const { sourceText, page } = resumedPage(4, "<br>");
  const breakToken = token(sourceText, 0);
  const range = document.createRange();
  range.setStart(page, 1);
  range.setEndAfter(page.lastChild ?? page);

  correctBreakToken(breakToken, range, token(sourceText, 4));

  assert.equal(breakToken.offset, 0);
});

test("no token or no overflow changes nothing", () => {
  const { sourceText, page } = resumedPage(4);
  const firstText = page.firstChild;
  assert.ok(firstText);
  const overflow = overflowAt(page, firstText, 3);
  const previous = token(sourceText, 4);
  const breakToken = token(sourceText, 3);

  assert.doesNotThrow(() => correctBreakToken(undefined, overflow, previous));
  correctBreakToken(breakToken, undefined, previous);

  assert.equal(breakToken.offset, 3);
});

// A source of links with repeated separators, and a page rendering it in full, as Paged.js does
// before cutting the overflow: copies with the same `data-ref`s.
const LINKS = `<a data-ref="a">one</a> · <a data-ref="b">two</a> · <a data-ref="c">three</a>`;
const linksPage = (html = LINKS) => {
  const sourceRoot = document.createDocumentFragment();
  const source = document.createElement("p");
  source.innerHTML = html;
  sourceRoot.append(source);
  const page = document.createElement("p");
  page.innerHTML = html;
  return { source, page };
};

test("a break in a later copy of a repeated text resumes at that copy, on a first page too", () => {
  const { source, page } = linksPage();
  // Paged.js takes the second separator for the first.
  const breakToken = token(source.childNodes[1], 1);

  correctBreakToken(breakToken, overflowAt(page, page.childNodes[3], 1), undefined);

  assert.equal(breakToken.node, source.childNodes[3]);
  assert.equal(breakToken.offset, 1);
});

test("a break just before a later copy of a repeated text resumes at that copy", () => {
  const { source, page } = linksPage();
  const breakToken = token(source.childNodes[1], 0);

  correctBreakToken(breakToken, overflowBefore(page, page.childNodes[3]), token(source.childNodes[0]));

  assert.equal(breakToken.node, source.childNodes[3]);
  assert.equal(breakToken.offset, 0);
});

test("a later text included in the parent's first text resumes at that text, not at the parent", () => {
  const { source, page } = linksPage(` · <a data-ref="a">one</a> · `);
  // Paged.js gives the parent itself when it finds the text first in its parent.
  const breakToken = token(source, 0);

  correctBreakToken(breakToken, overflowAt(page, page.childNodes[2], 1), undefined);

  assert.equal(breakToken.node, source.childNodes[2]);
  assert.equal(breakToken.offset, 1);
});

test("texts between the element and the break are counted", () => {
  const { source, page } = linksPage(`<a data-ref="a">one</a>`);
  for (const parent of [source, page]) parent.append(document.createTextNode(" · "), document.createTextNode(" · "));
  const breakToken = token(source.childNodes[1], 1);

  correctBreakToken(breakToken, overflowAt(page, page.childNodes[2], 1), undefined);

  assert.equal(breakToken.node, source.childNodes[2]);
});

test("a source text that doesn't match the rendered one is left alone", () => {
  const { source, page } = linksPage();
  source.childNodes[3].textContent = " / ";
  const breakToken = token(source.childNodes[1], 1);

  correctBreakToken(breakToken, overflowAt(page, page.childNodes[3], 1), undefined);

  assert.equal(breakToken.node, source.childNodes[1]);
});

test("a break in a resumed text stays in it when an earlier text in its parent includes it", () => {
  const { source } = linksPage(`xxxxxx<strong data-ref="a">b</strong>xxxxxx`);
  const resumedText = source.childNodes[2];
  const page = document.createElement("p");
  page.textContent = "xxxx";
  const firstText = page.firstChild;
  assert.ok(firstText);
  // Paged.js takes the text for the first one, which includes it.
  const breakToken = token(source.childNodes[0], 3);

  correctBreakToken(breakToken, overflowAt(page, firstText, 3), token(resumedText, 2));

  assert.equal(breakToken.node, resumedText);
  assert.equal(breakToken.offset, 5);
});

test("a break in a text with no element before it resumes at that text, not an earlier one including it", () => {
  const { source, page } = linksPage();
  for (const parent of [source, page]) {
    parent.replaceChildren(document.createTextNode("xxxx"), document.createTextNode(" - "), document.createTextNode("xxxx"));
  }
  const breakToken = token(source.childNodes[0], 2);

  correctBreakToken(breakToken, overflowAt(page, page.childNodes[2], 2), undefined);

  assert.equal(breakToken.node, source.childNodes[2]);
  assert.equal(breakToken.offset, 2);
});

test("a break after an element a page resumed in is counted from that element, with no offset", () => {
  const { source } = linksPage(`a<strong data-ref="a">bbbb</strong>cccc`);
  const strongText = source.childNodes[1].firstChild;
  assert.ok(strongText);
  const page = document.createElement("p");
  page.innerHTML = `<strong data-ref="a">bb</strong>cccc`;
  const breakToken = token(source.childNodes[2], 1);

  correctBreakToken(breakToken, overflowAt(page, page.childNodes[1], 1), token(strongText, 2));

  assert.equal(breakToken.node, source.childNodes[2]);
  assert.equal(breakToken.offset, 1);
});

test("a break just before a text first in its element stays at the element, as Paged.js has it", () => {
  const { source, page } = linksPage(`xxxx<a data-ref="a">one</a>`);
  const breakToken = token(source, 0);

  correctBreakToken(breakToken, overflowBefore(page, page.childNodes[0]), undefined);

  assert.equal(breakToken.node, source);
  assert.equal(breakToken.offset, 0);
});

test("a break moving on inside a text resumed at its start isn't taken for a loop", () => {
  const { sourceText, page } = resumedPage(0);
  const firstText = page.firstChild;
  assert.ok(firstText);
  const previous = token(sourceText, 0);
  const breakToken = token(sourceText, 3);
  assert.ok(breakToken.equals(previous), "Paged.js no longer takes this for a loop");

  correctBreakToken(breakToken, overflowAt(page, firstText, 3), previous);

  assert.equal(breakToken.equals(previous), false);
});

test("a break not moving on from where the page resumed is still a loop", () => {
  const { sourceText, page } = resumedPage(0);
  const firstText = page.firstChild;
  assert.ok(firstText);
  const previous = token(sourceText, 0);
  const breakToken = token(sourceText, 0);

  correctBreakToken(breakToken, overflowAt(page, firstText, 0), previous);

  assert.ok(breakToken.equals(previous));
});
