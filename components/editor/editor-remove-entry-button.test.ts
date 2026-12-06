import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";
import type { RemoveEntryButtonProps } from "./editor-remove-entry-button.tsx";

const modules = await loadComponents([join(import.meta.dirname, "editor-remove-entry-button.tsx")]);
const RemoveEntryButton = modules["editor-remove-entry-button"].RemoveEntryButton as FunctionComponent<RemoveEntryButtonProps>;

after(closeDom);

test("the remove button shows a trash icon and \"Remove\", is named after its entry, and doesn't submit a form", async () => {
  const { container, unmount } = await render(createElement(RemoveEntryButton, { name: "Kalye · Designer", onRemove: () => {} }));
  const button = container.querySelector("button");
  assert.ok(button, "no button");
  assert.equal(button.type, "button");
  assert.equal(textOf(button), "Remove");
  assert.equal(button.getAttribute("aria-label"), "Remove Kalye · Designer");
  const icon = button.querySelector("svg.lucide-trash-2");
  assert.ok(icon, "the button has no trash icon");
  assert.equal(icon.getAttribute("aria-hidden"), "true");
  await unmount();
});

test("a blank or whitespace name is \"untitled entry\"", async () => {
  for (const name of ["", "   "]) {
    const { container, unmount } = await render(createElement(RemoveEntryButton, { name, onRemove: () => {} }));
    assert.equal(container.querySelector("button")?.getAttribute("aria-label"), "Remove untitled entry");
    await unmount();
  }
});

test("clicking the remove button calls onRemove", async () => {
  let clicks = 0;
  const { container, unmount } = await render(createElement(RemoveEntryButton, { name: "Kalye", onRemove: () => (clicks += 1) }));
  await act(async () => container.querySelector("button")?.click());
  assert.equal(clicks, 1);
  await unmount();
});
