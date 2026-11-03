import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { removeBreakHyphen } from "./remove-break-hyphen.ts";

// removeBreakHyphen only reads and changes nodes, so a document is all it needs.
const { document } = new JSDOM("<!doctype html><html><body></body></html>").window;

const pageOf = (html: string) => {
  const page = document.createElement("div");
  page.innerHTML = html;
  return page;
};

test("takes the hyphen Paged.js added off the text it broke, and its mark off the text's parent", () => {
  const page = pageOf(`<ul><li>Whole</li><li class="pagedjs_hyphen">Bro‑</li></ul>`);

  removeBreakHyphen(page);

  assert.equal(page.innerHTML, `<ul><li>Whole</li><li class="">Bro</li></ul>`);
});

test("only takes off the hyphen at the end of the broken text, not the ones the text has", () => {
  const page = pageOf(`<p class="pagedjs_hyphen"><b>non‑breaking</b> and non‑‑</p>`);

  removeBreakHyphen(page);

  assert.equal(page.textContent, "non‑breaking and non‑");
});

test("a page that didn't break in a word stays as it is", () => {
  const html = `<p>A non‑breaking hyphen‑</p>`;
  const page = pageOf(html);

  removeBreakHyphen(page);

  assert.equal(page.innerHTML, html);
});
