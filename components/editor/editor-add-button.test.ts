import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

type AddButtonProps = { label: string; onClick: () => void };

const modules = await loadComponents([join(import.meta.dirname, "editor-add-button.tsx")]);
const AddButton = modules["editor-add-button"].AddButton as FunctionComponent<AddButtonProps>;

after(closeDom);

test("the add button shows a plus icon and its label, and doesn't submit a form", async () => {
  const { container, unmount } = await render(createElement(AddButton, { label: "Add link", onClick: () => {} }));
  const button = container.querySelector("button");
  assert.ok(button, "no button");
  assert.equal(button.type, "button");
  assert.equal(textOf(button), "Add link");
  const icon = button.querySelector("svg.lucide-plus");
  assert.ok(icon, "the button has no plus icon");
  assert.equal(icon.getAttribute("aria-hidden"), "true");
  await unmount();
});

test("clicking the add button calls its handler prop", async () => {
  let clicks = 0;
  const { container, unmount } = await render(createElement(AddButton, { label: "Add link", onClick: () => (clicks += 1) }));
  await act(async () => container.querySelector("button")?.click());
  assert.equal(clicks, 1);
  await unmount();
});
