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
