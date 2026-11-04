import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { correctBreakToken } from "./correct-break-token.ts";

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

test("a break in the text a page resumed in is counted from where the page resumed", () => {
  const { sourceText, page } = resumedPage(4);
  const firstText = page.firstChild;
  assert.ok(firstText);
  const breakToken = { node: sourceText, offset: 3 };

  correctBreakToken(breakToken, overflowAt(page, firstText, 3), { node: sourceText, offset: 4 });

  assert.deepEqual(breakToken, { node: sourceText, offset: 7 });
});

test("a break on a first page, whose start has no offset, is its place in the text", () => {
  const { sourceText, page } = resumedPage(0);
  const firstText = page.firstChild;
  assert.ok(firstText);
  const breakToken = { node: sourceText, offset: 3 };

  correctBreakToken(breakToken, overflowAt(page, firstText, 3), { node: sourceText });

  assert.equal(breakToken.offset, 3);
});

test("a break in another text of the same element doesn't get the resumed text's offset", () => {
  const { sourceText, page } = resumedPage(4, "<br>abc");
  const laterText = page.lastChild;
  assert.ok(laterText);
  // Paged.js takes the later text for the first one, whose text includes it.
  const breakToken = { node: sourceText, offset: 2 };

  correctBreakToken(breakToken, overflowAt(page, laterText, 2), { node: sourceText, offset: 4 });

  assert.equal(breakToken.offset, 2);
});

test("a break in a different source text is left alone", () => {
  const { sourceText, page } = resumedPage(4);
  const firstText = page.firstChild;
  assert.ok(firstText);
  const breakToken = { node: document.createTextNode("abc"), offset: 2 };

  correctBreakToken(breakToken, overflowAt(page, firstText, 2), { node: sourceText, offset: 4 });

  assert.equal(breakToken.offset, 2);
});

test("a break between elements is left alone", () => {
  const { sourceText, page } = resumedPage(4, "<br>");
  const breakToken = { node: sourceText, offset: 0 };
  const range = document.createRange();
  range.setStart(page, 1);
  range.setEndAfter(page.lastChild ?? page);

  correctBreakToken(breakToken, range, { node: sourceText, offset: 4 });

  assert.equal(breakToken.offset, 0);
});

test("no token, no overflow or no previous token changes nothing", () => {
  const { sourceText, page } = resumedPage(4);
  const firstText = page.firstChild;
  assert.ok(firstText);
  const overflow = overflowAt(page, firstText, 3);
  const previous = { node: sourceText, offset: 4 };
  const breakToken = { node: sourceText, offset: 3 };

  assert.doesNotThrow(() => correctBreakToken(undefined, overflow, previous));
  correctBreakToken(breakToken, undefined, previous);
  correctBreakToken(breakToken, overflow, undefined);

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
  const breakToken = { node: source.childNodes[1], offset: 1 };

  correctBreakToken(breakToken, overflowAt(page, page.childNodes[3], 1), undefined);

  assert.equal(breakToken.node, source.childNodes[3]);
  assert.equal(breakToken.offset, 1);
});

test("a break just before a later copy of a repeated text resumes at that copy", () => {
  const { source, page } = linksPage();
  const breakToken = { node: source.childNodes[1], offset: 0 };
  const range = document.createRange();
  range.selectNode(page.childNodes[3]);
  range.setEndAfter(page.lastChild ?? page);

  correctBreakToken(breakToken, range, { node: source.childNodes[1] });

  assert.equal(breakToken.node, source.childNodes[3]);
  assert.equal(breakToken.offset, 0);
});

test("a later text included in the parent's first text resumes at that text, not at the parent", () => {
  const { source, page } = linksPage(` · <a data-ref="a">one</a> · `);
  // Paged.js gives the parent itself when it finds the text first in its parent.
  const breakToken = { node: source, offset: 0 };

  correctBreakToken(breakToken, overflowAt(page, page.childNodes[2], 1), undefined);

  assert.equal(breakToken.node, source.childNodes[2]);
  assert.equal(breakToken.offset, 1);
});

test("texts between the element and the break are counted", () => {
  const { source, page } = linksPage(`<a data-ref="a">one</a>`);
  for (const parent of [source, page]) parent.append(document.createTextNode(" · "), document.createTextNode(" · "));
  const breakToken = { node: source.childNodes[1], offset: 1 };

  correctBreakToken(breakToken, overflowAt(page, page.childNodes[2], 1), undefined);

  assert.equal(breakToken.node, source.childNodes[2]);
});

test("a source text that doesn't match the rendered one is left alone", () => {
  const { source, page } = linksPage();
  source.childNodes[3].textContent = " / ";
  const breakToken = { node: source.childNodes[1], offset: 1 };

  correctBreakToken(breakToken, overflowAt(page, page.childNodes[3], 1), undefined);

  assert.equal(breakToken.node, source.childNodes[1]);
});
