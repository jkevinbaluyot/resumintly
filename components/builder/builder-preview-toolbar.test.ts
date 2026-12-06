import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import {
  previewToolbarFixture,
  previewToolbarSinglePageFixture,
  type PreviewToolbarData,
  type PreviewToolbarEvents,
} from "../../lib/builder-fixture.ts";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

const modules = await loadComponents([join(import.meta.dirname, "builder-preview-toolbar.tsx")]);
const BuilderPreviewToolbar = modules["builder-preview-toolbar"].BuilderPreviewToolbar as FunctionComponent<
  PreviewToolbarData & PreviewToolbarEvents
>;

after(closeDom);

const noop = () => {};

// Renders the toolbar with `data` and the given handlers (no-ops by default).
const renderToolbar = (data: PreviewToolbarData, events: Partial<PreviewToolbarEvents> = {}) =>
  render(createElement(BuilderPreviewToolbar, { ...data, onZoomIn: noop, onZoomOut: noop, ...events }));

// The text left once the nodes hidden by `hiddenClass` (e.g. "max-lg:hidden" below lg) are dropped.
const shownText = (root: Element, hiddenClass: string) => {
  const copy = root.cloneNode(true) as Element;
  for (const hidden of copy.querySelectorAll(`[class~="${hiddenClass}"]`)) hidden.remove();
  return textOf(copy);
};

test("the toolbar shows the read-only chip, then the page counter and the zoom", async () => {
  const { container, unmount } = await renderToolbar(previewToolbarFixture);
  const text = shownText(container, "lg:hidden");
  let from = 0;
  for (const item of ["Read-only preview · A4", "Page 1 of 2", "76%"]) {
    const at = text.indexOf(item, from);
    assert.ok(at >= from, `"${item}" is missing or out of order in the toolbar: ${text}`);
    from = at + item.length;
  }
  assert.ok(container.querySelector("svg.lucide-eye"), "the chip has no eye icon");
  // The chip is a flex row: a label split over several children would get the gap between its words.
  const chip = container.querySelector("p");
  assert.ok(chip, "the toolbar has no chip");
  const parts = [...chip.childNodes].filter((node) => node.nodeName.toLowerCase() !== "svg" && node.textContent?.trim());
  assert.equal(parts.length, 1, "the chip's label is split over several flex items");
  await unmount();
});

test("below lg, the toolbar shows the Preview · A4 chip and the page counter, without the zoom", async () => {
  const { container, unmount } = await renderToolbar(previewToolbarFixture);
  const text = shownText(container, "max-lg:hidden");
  assert.ok(text.startsWith("Preview · A4"), `the chip doesn't read Preview · A4: ${text}`);
  assert.ok(text.endsWith("Page 1 of 2"), `the zoom shows or the counter is missing: ${text}`);
  assert.ok(container.querySelector("p svg.lucide-eye"), "the chip has no eye icon");
  await unmount();
});

test("the counter and the percentage show the page, pageCount and zoom props", async () => {
  const { container, unmount } = await renderToolbar({ page: 3, pageCount: 5, zoom: 120 });
  const text = textOf(container);
  assert.ok(text.includes("Page 3 of 5"), `no "Page 3 of 5" in: ${text}`);
  assert.ok(text.includes("120%"), `no "120%" in: ${text}`);
  assert.ok(!text.includes("76%"), "the toolbar shows a fixed zoom");
  await unmount();
});

test("the zoom buttons are named Zoom out and Zoom in and sit around the percentage", async () => {
  const { container, unmount } = await renderToolbar(previewToolbarFixture);
  const buttons = [...container.querySelectorAll("button")];
  assert.deepEqual(
    buttons.map((button) => button.getAttribute("aria-label")),
    ["Zoom out", "Zoom in"],
  );
  for (const button of buttons) {
    assert.equal(button.type, "button", `${button.getAttribute("aria-label")} is not type="button"`);
  }
  const [zoomOut, zoomIn] = buttons;
  assert.ok(zoomOut.querySelector("svg.lucide-minus"), "Zoom out has no minus icon");
  assert.ok(zoomIn.querySelector("svg.lucide-plus"), "Zoom in has no plus icon");
  const percent = container.querySelector("p[aria-live]");
  assert.ok(percent, "no zoom percentage");
  assert.ok(zoomOut.compareDocumentPosition(percent) & window.Node.DOCUMENT_POSITION_FOLLOWING, "− is not before 76%");
  assert.ok(percent.compareDocumentPosition(zoomIn) & window.Node.DOCUMENT_POSITION_FOLLOWING, "+ is not after 76%");
  await unmount();
});

test("the zoom buttons call their handler props", async () => {
  const calls: string[] = [];
  const { container, unmount } = await renderToolbar(previewToolbarFixture, {
    onZoomIn: () => calls.push("in"),
    onZoomOut: () => calls.push("out"),
  });
  const button = (label: string) => {
    const found = container.querySelector(`button[aria-label="${label}"]`);
    assert.ok(found instanceof window.HTMLButtonElement, `no ${label} button`);
    return found;
  };
  await act(async () => button("Zoom out").click());
  assert.deepEqual(calls, ["out"]);
  await act(async () => button("Zoom in").click());
  assert.deepEqual(calls, ["out", "in"]);
  await unmount();
});

test("a one-page resume still shows the counter as Page 1 of 1", async () => {
  const { container, unmount } = await renderToolbar(previewToolbarSinglePageFixture);
  const text = textOf(container);
  assert.ok(text.includes("Page 1 of 1"), `no "Page 1 of 1" in: ${text}`);
  assert.ok(text.includes("76%"), `no "76%" in: ${text}`);
  await unmount();
});

test("with no page count, the toolbar shows no counter, and still shows the zoom", async () => {
  const { container, unmount } = await renderToolbar({ page: 1, pageCount: undefined, zoom: 76 });
  const text = textOf(container);
  assert.ok(!text.includes("Page"), `a counter in: ${text}`);
  assert.ok(text.includes("76%"), `no "76%" in: ${text}`);
  await unmount();
});

test("the zoom percentage is a polite live region, announced whole as Zoom 76%", async () => {
  const { container, unmount } = await renderToolbar(previewToolbarFixture);
  const percent = container.querySelector("p[aria-live]");
  assert.ok(percent, "no zoom percentage");
  assert.equal(percent.getAttribute("aria-live"), "polite");
  // Without aria-atomic, a change would announce only the new number, not the "Zoom" before it.
  assert.equal(percent.getAttribute("aria-atomic"), "true");
  assert.equal(textOf(percent), "Zoom 76%");
  const label = percent.querySelector("span.sr-only");
  assert.ok(label, "the Zoom prefix is not screen-reader only");
  assert.equal(textOf(label), "Zoom");
  await unmount();
});
