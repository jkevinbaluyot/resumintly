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

// An entry taller than a page: before the split the preview lets it break inside
// (break-inside: auto, so no .avoid here), and its section too when that is taller.
test("a break among the bullets of an entry taller than a page is kept, so the entry splits", () => {
  const rendered = page(`
    <section data-boxes="0,0,1000;200,0,1000;400,0,300">
      <h2 data-boxes="0,0,40">Experience</h2>
      <div class="avoid" data-boxes="0,40,100"><p>a short job</p></div>
      <div data-boxes="0,140,860;200,0,1000;400,0,300">
        <p data-boxes="0,140,20">Giant Company</p>
        <ul data-boxes="0,160,840;200,0,1000;400,0,300">
          <li data-boxes="0,160,840">bullets that fit</li>
          <li id="bullet" data-boxes="200,0,20">the first bullet past the page</li>
        </ul>
      </div>
    </section>`);
  assert.equal(keepTogether(overflowAt(rendered, byId("bullet")), rendered, bounds), undefined);
});

test("a break in an entry still marked avoid but taller than a page is kept, even inside an avoid section", () => {
  const rendered = page(`
    <p data-boxes="0,0,100">intro</p>
    <section class="avoid" data-boxes="0,100,900;200,0,1000;400,0,200">
      <h2 data-boxes="0,100,40">Experience</h2>
      <div class="avoid" data-boxes="0,140,860;200,0,1000;400,0,200">
        <ul data-boxes="0,160,840;200,0,1000;400,0,200"><li data-boxes="0,160,840">a</li><li id="bullet" data-boxes="200,0,20">b</li></ul>
      </div>
    </section>`);
  assert.equal(keepTogether(overflowAt(rendered, byId("bullet")), rendered, bounds), undefined);
});

test("a break in the text of one paragraph or one bullet taller than a page is kept", () => {
  const summary = page(`
    <section data-boxes="0,0,1000;200,0,900">
      <h2 data-boxes="0,0,40">Summary</h2>
      <p id="text" data-boxes="0,40,960;200,0,900">one huge paragraph</p>
    </section>`);
  const text = byId("text").firstChild;
  assert.ok(text);
  const inText = document.createRange();
  inText.setStart(text, 9);
  inText.setEndAfter(summary.lastChild ?? summary);
  assert.equal(keepTogether(inText, summary, bounds), undefined, "a break in a paragraph taller than a page was moved");

  const bullet = page(`
    <div data-boxes="0,0,1000;200,0,600">
      <ul data-boxes="0,60,940;200,0,600"><li data-boxes="0,60,20">short</li><li id="long" data-boxes="0,80,920;200,0,580">one huge bullet</li></ul>
    </div>`);
  const words = byId("long").firstChild;
  assert.ok(words);
  const inBullet = document.createRange();
  inBullet.setStart(words, 4);
  inBullet.setEndAfter(bullet.lastChild ?? bullet);
  assert.equal(keepTogether(inBullet, bullet, bounds), undefined, "a break in a bullet taller than a page was moved");
});

// Moving the break before the page's first content would leave the page empty, and
// Paged.js would lay the same content out again and stop with "Layout repeated".
test("a break is never moved before the page's first content, even below a top margin", () => {
  const rendered = page(`
    <section data-boxes="0,0,1000;200,0,40">
      <div class="avoid" data-boxes="0,10,950;200,0,40"><p id="line" data-boxes="200,0,20">line</p></div>
    </section>`);
  assert.equal(keepTogether(overflowAt(rendered, byId("line")), rendered, bounds), undefined, "the entry was moved off its page");

  const headed = page(`
    <h2 data-boxes="0,10,40">Sub</h2>
    <div class="avoid" data-boxes="0,50,950;200,0,20"><p id="line" data-boxes="200,0,20">line</p></div>`);
  const moved = keepTogether(overflowAt(headed, byId("line")), headed, bounds);
  assert.notEqual(startOf(moved), headed.firstElementChild, "the heading and its entry were moved off their page");
});
