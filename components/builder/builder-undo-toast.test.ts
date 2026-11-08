import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

const modules = await loadComponents([join(import.meta.dirname, "builder-undo-toast.tsx")]);
const BuilderUndoToast = modules["builder-undo-toast"].BuilderUndoToast as FunctionComponent<{
  shown: boolean;
  onUndo: () => void;
}>;

after(closeDom);

test("the live region is there with no text while the toast is hidden", async () => {
  const { container, unmount } = await render(createElement(BuilderUndoToast, { shown: false, onUndo: () => {} }));
  const status = container.querySelector('[role="status"]');
  assert.ok(status, "no live region");
  assert.equal(textOf(status), "");
  assert.equal(status.querySelector("button"), null);
  await unmount();
});

test("shown, it says the resume was imported inside the live region", async () => {
  const { container, unmount } = await render(createElement(BuilderUndoToast, { shown: true, onUndo: () => {} }));
  const status = container.querySelector('[role="status"]');
  assert.ok(status, "no live region");
  assert.ok(textOf(status).includes("Resume imported."));
  assert.equal(textOf(status.querySelector("button")), "Undo import");
  await unmount();
});

test("the Undo import button calls onUndo", async () => {
  let calls = 0;
  const { container, unmount } = await render(createElement(BuilderUndoToast, { shown: true, onUndo: () => void (calls += 1) }));
  const button = container.querySelector("button");
  assert.ok(button, "no button");
  await act(async () => button.click());
  assert.equal(calls, 1);
  await unmount();
});
