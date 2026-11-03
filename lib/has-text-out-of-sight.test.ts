import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

// jsdom lays nothing out, so a text's boxes are given by its parent's data-rects:
// "left,top,width,height" per line, separated by ";".
const dom = new JSDOM("<!doctype html><html><body></body></html>");
Object.assign(globalThis, { document: dom.window.document, NodeFilter: dom.window.NodeFilter });
const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
dom.window.Range.prototype.getClientRects = function (this: Range) {
  const rects = (this.startContainer.parentElement?.dataset.rects ?? "")
    .split(";")
    .filter(Boolean)
    .map((spec) => rect(...(spec.split(",").map(Number) as [number, number, number, number])));
  return Object.assign(rects, { item: (index: number) => rects[index] ?? null }) as unknown as DOMRectList;
};
const { hasTextOutOfSight } = await import("./has-text-out-of-sight.ts");

// A page's content box, 500 px wide and 800 px tall, holding `html`.
const page = (html: string) => {
  document.body.innerHTML = `<div id="content">${html}</div>`;
  const content = document.getElementById("content");
  assert.ok(content);
  content.getBoundingClientRect = () => rect(0, 0, 500, 800);
  return content;
};

test("text inside the content box is in sight", () => {
  assert.equal(hasTextOutOfSight(page(`<p data-rects="0,0,500,20;0,20,300,20">Ada</p>`)), false);
});

test("text in the next column, past the right edge, is out of sight", () => {
  assert.equal(hasTextOutOfSight(page(`<p data-rects="0,780,500,20;1500,0,500,20">Ada</p>`)), true);
});

test("text past the foot is out of sight", () => {
  assert.equal(hasTextOutOfSight(page(`<p data-rects="0,790,500,20">Ada</p>`)), true);
});

test("out-of-sight text is found after text in sight", () => {
  const content = page(`<p data-rects="0,0,500,20">Ada</p><div><p data-rects="1500,0,500,20">Byron</p></div>`);
  assert.equal(hasTextOutOfSight(content), true);
});

test("a line box overhanging the foot a little is in sight", () => {
  assert.equal(hasTextOutOfSight(page(`<p data-rects="0,782,500,20">Ada</p>`)), false);
});

test("a heading's tight leading overhanging the top is in sight", () => {
  assert.equal(hasTextOutOfSight(page(`<h1 data-rects="0,-4,500,30">Ada</h1>`)), false);
});

test("text starting on the right edge, within rounding, is in sight", () => {
  assert.equal(hasTextOutOfSight(page(`<p data-rects="500.5,0,4,20">Ada</p>`)), false);
});

test("a box with no width doesn't count, wherever it is", () => {
  assert.equal(hasTextOutOfSight(page(`<p data-rects="1500,0,0,20">Ada</p>`)), false);
});

test("blank text doesn't count, wherever it is", () => {
  assert.equal(hasTextOutOfSight(page(`<p data-rects="1500,0,4,20"> \n </p>`)), false);
});

test("an empty page has nothing out of sight", () => {
  assert.equal(hasTextOutOfSight(page("")), false);
});
