import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

// keepTogether reads computed styles and creates ranges, so it needs a document. jsdom lays
// nothing out, so each element's boxes are given by data-boxes: "left,top,height" per column
// it runs through, separated by ";". The page's column is left 0; the overflow column is 200.
const dom = new JSDOM("<!doctype html><html><body></body></html>");
Object.assign(globalThis, {
  document: dom.window.document,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
});
const box = (left: number, top: number, height: number) =>
  ({ left, top, height, right: left + 100, bottom: top + height, width: 100, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
dom.window.HTMLElement.prototype.getClientRects = function (this: HTMLElement) {
  const boxes = (this.dataset.boxes ?? "")
    .split(";")
    .filter(Boolean)
    .map((spec) => box(...(spec.split(",").map(Number) as [number, number, number])));
  return Object.assign(boxes, { item: (index: number) => boxes[index] ?? null }) as unknown as DOMRectList;
};
const { keepTogether } = await import("./keep-together.ts");

// The page's content box: the first column, 1000 px tall.
const bounds = box(0, 0, 1000);

// Renders a page's content; `.avoid` blocks don't break inside and `h2`s don't break after.
const page = (html: string) => {
  document.body.innerHTML = `<style>.avoid { break-inside: avoid } h2 { break-after: avoid }</style><div id="rendered">${html}</div>`;
  const rendered = document.getElementById("rendered");
  assert.ok(rendered);
  return rendered;
};

const byId = (id: string) => {
  const element = document.getElementById(id);
  assert.ok(element, `no #${id}`);
  return element;
};

// The overflow Paged.js finds: from just before `node` to the end of the page's content.
const overflowAt = (rendered: Element, node: Node) => {
  const range = document.createRange();
  range.setStartBefore(node);
  range.setEndAfter(rendered.lastChild ?? rendered);
  return range;
};

// The element the new overflow starts at.
const startOf = (range: Range | undefined) => range && range.startContainer.childNodes[range.startOffset];

test("a page with no overflow is left alone", () => {
  const rendered = page(`<div class="avoid" data-boxes="0,0,500"><p>fits</p></div>`);
  assert.equal(keepTogether(undefined, rendered, bounds), undefined);
});

test("a break inside an entry that runs past the page moves before the entry", () => {
  const rendered = page(`
    <div class="avoid" data-boxes="0,0,900"><p>one</p></div>
    <div id="entry" class="avoid" data-boxes="0,900,100;200,0,100"><p data-boxes="0,900,100">a</p><p id="b" data-boxes="200,0,100">b</p></div>`);
  const moved = keepTogether(overflowAt(rendered, byId("b")), rendered, bounds);
  assert.equal(startOf(moved), byId("entry"));
  assert.equal(moved?.endContainer, rendered, "the overflow no longer runs to the end of the page");
});

test("a break in the text of an entry moves before the entry", () => {
  const rendered = page(`
    <p data-boxes="0,0,900">intro</p>
    <div id="entry" class="avoid" data-boxes="0,900,100;200,0,100"><p id="text" data-boxes="0,900,100;200,0,100">long text</p></div>`);
  const text = byId("text").firstChild;
  assert.ok(text);
  const overflow = document.createRange();
  overflow.setStart(text, 4);
  overflow.setEndAfter(rendered.lastChild ?? rendered);
  assert.equal(startOf(keepTogether(overflow, rendered, bounds)), byId("entry"));
});

test("a section that fits on a page moves whole, not just the entry the break is in", () => {
  const rendered = page(`
    <p data-boxes="0,0,600">intro</p>
    <section id="section" class="avoid" data-boxes="0,600,400;200,0,100">
      <h2 data-boxes="0,600,40">Education</h2>
      <div class="avoid" data-boxes="0,640,360;200,0,100"><p id="line" data-boxes="200,0,100">line</p></div>
    </section>`);
  assert.equal(startOf(keepTogether(overflowAt(rendered, byId("line")), rendered, bounds)), byId("section"));
});

// As seen in Chrome: the browser had already moved the whole section to the next column,
// but Paged.js broke inside its first entry.
test("a break inside a section that starts past the page moves before the section", () => {
  const rendered = page(`
    <p data-boxes="0,0,900">intro</p>
    <section id="section" class="avoid" data-boxes="200,0,556">
      <h2 data-boxes="200,0,22">Experience</h2>
      <div class="avoid" data-boxes="200,22,80"><p id="location" data-boxes="200,22,15">Manila</p></div>
    </section>`);
  assert.equal(startOf(keepTogether(overflowAt(rendered, byId("location")), rendered, bounds)), byId("section"));
});

test("in a section taller than a page, the break moves before the entry and a heading just above it", () => {
  const rendered = page(`
    <section class="avoid" data-boxes="0,0,1000;200,0,1000;400,0,400">
      <h2 data-boxes="0,0,40">Experience</h2>
      <div class="avoid" data-boxes="0,40,800"><p>job one</p></div>
      <h2 id="heading" data-boxes="0,850,40">Sub</h2>
      <div class="avoid" data-boxes="0,890,110;200,0,200"><p id="bullet" data-boxes="200,0,100">bullet</p></div>
    </section>`);
  assert.equal(startOf(keepTogether(overflowAt(rendered, byId("bullet")), rendered, bounds)), byId("heading"));
});

test("a break before a whole block, outside any avoid block, or in a block taller than a page or at the page top, is kept", () => {
  const before = page(`<p data-boxes="0,0,950">a</p><div id="next" class="avoid" data-boxes="200,0,200"><p>b</p></div>`);
  assert.equal(keepTogether(overflowAt(before, byId("next")), before, bounds), undefined);

  const plain = page(`<p data-boxes="0,0,900">a</p><p id="next" data-boxes="0,900,100;200,0,100">b</p>`);
  assert.equal(keepTogether(overflowAt(plain, byId("next").firstChild ?? plain), plain, bounds), undefined);

  const tall = page(`<div class="avoid" data-boxes="0,100,900;200,0,600"><p id="line" data-boxes="200,0,20">line</p></div>`);
  assert.equal(keepTogether(overflowAt(tall, byId("line")), tall, bounds), undefined, "a block taller than a page was moved");

  const atTop = page(`<div class="avoid" data-boxes="0,0,1000;200,0,20"><p id="line" data-boxes="200,0,20">line</p></div>`);
  assert.equal(keepTogether(overflowAt(atTop, byId("line")), atTop, bounds), undefined, "a block at the page top was moved");
});
