import { after, test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { closeDom, render } from "./test-dom.ts";

after(closeDom);

// These tests run in order and share the document, as the tests of one file do.

test("a test may end with its render still mounted", async () => {
  const { container } = await render(createElement("p", null, "left mounted"));
  assert.equal(container.textContent, "left mounted");
});

test("the next test starts with an empty document", () => {
  assert.equal(document.body.innerHTML, "");
});

test("unmount empties the document and can be called again", async () => {
  const { unmount } = await render(createElement("p", null, "unmounted twice"));
  await unmount();
  assert.equal(document.body.innerHTML, "");
  await unmount();
  assert.equal(document.body.innerHTML, "");
});

test("a render that throws leaves nothing mounted for the next test", async () => {
  const Broken = () => {
    throw new Error("render failed");
  };
  await assert.rejects(render(createElement(Broken)), /render failed/);
});

test("the document is empty after a render threw", () => {
  assert.equal(document.body.innerHTML, "");
});
