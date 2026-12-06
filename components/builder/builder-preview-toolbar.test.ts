import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { createElement, type FunctionComponent } from "react";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

const modules = await loadComponents([join(import.meta.dirname, "builder-preview-toolbar.tsx")]);
const BuilderPreviewToolbar = modules["builder-preview-toolbar"].BuilderPreviewToolbar as FunctionComponent;

after(closeDom);

const renderToolbar = () => render(createElement(BuilderPreviewToolbar));

// The text left once the nodes hidden by `hiddenClass` (e.g. "max-lg:hidden" below lg) are dropped.
const shownText = (root: Element, hiddenClass: string) => {
  const copy = root.cloneNode(true) as Element;
  for (const hidden of copy.querySelectorAll(`[class~="${hiddenClass}"]`)) hidden.remove();
  return textOf(copy);
};

test("from lg, the toolbar shows only the Read-only preview · A4 chip", async () => {
  const { container, unmount } = await renderToolbar();
  assert.equal(shownText(container, "lg:hidden"), "Read-only preview · A4");
  assert.ok(container.querySelector("svg.lucide-eye"), "the chip has no eye icon");
  // The chip is a flex row: a label split over several children would get the gap between its words.
  const chip = container.querySelector("p");
  assert.ok(chip, "the toolbar has no chip");
  const parts = [...chip.childNodes].filter((node) => node.nodeName.toLowerCase() !== "svg" && node.textContent?.trim());
  assert.equal(parts.length, 1, "the chip's label is split over several flex items");
  await unmount();
});

test("below lg, the toolbar shows only the Preview · A4 chip", async () => {
  const { container, unmount } = await renderToolbar();
  assert.equal(shownText(container, "max-lg:hidden"), "Preview · A4");
  assert.ok(container.querySelector("p svg.lucide-eye"), "the chip has no eye icon");
  await unmount();
});

test("the toolbar has no zoom buttons, zoom percentage or page counter", async () => {
  const { container, unmount } = await renderToolbar();
  assert.equal(container.querySelectorAll("button").length, 0, "the toolbar has buttons");
  assert.ok(!container.querySelector("[aria-live]"), "the toolbar has a live region");
  const text = textOf(container);
  assert.doesNotMatch(text, /%|Zoom|Page/, `the toolbar shows a zoom or a page counter: ${text}`);
  await unmount();
});
