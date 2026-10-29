import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { createElement, type FunctionComponent } from "react";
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

test("the toolbar shows the read-only chip, then the page counter and the zoom", async () => {
  const { container, unmount } = await renderToolbar(previewToolbarFixture);
  const text = textOf(container);
  let from = 0;
  for (const item of ["Read-only preview · A4", "Page 1 of 2", "76%"]) {
    const at = text.indexOf(item, from);
    assert.ok(at >= from, `"${item}" is missing or out of order in the toolbar: ${text}`);
    from = at + item.length;
  }
  assert.ok(container.querySelector("svg.lucide-eye"), "the chip has no eye icon");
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

test("a one-page resume still shows the counter as Page 1 of 1", async () => {
  const { container, unmount } = await renderToolbar(previewToolbarSinglePageFixture);
  const text = textOf(container);
  assert.ok(text.includes("Page 1 of 1"), `no "Page 1 of 1" in: ${text}`);
  assert.ok(text.includes("76%"), `no "76%" in: ${text}`);
  await unmount();
});
