import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

type Events = { onCancel: () => void; onConfirm: () => void };

const modules = await loadComponents([
  join(import.meta.dirname, "..", "confirm-dialog.tsx"),
  join(import.meta.dirname, "builder-start-blank-dialog.tsx"),
]);
const BuilderStartBlankDialog = modules["builder-start-blank-dialog"].BuilderStartBlankDialog as FunctionComponent<Events>;

after(closeDom);

const noop = () => {};

// Renders the dialog with the given handlers (no-ops by default).
const renderDialog = (events: Partial<Events> = {}) =>
  render(createElement(BuilderStartBlankDialog, { onCancel: noop, onConfirm: noop, ...events }));

test("the dialog shows the eraser icon and asks to start a blank resume", async () => {
  const { container, unmount } = await renderDialog();
  assert.ok(container.querySelector("svg.lucide-eraser"), "no eraser icon");
  assert.equal(textOf(container.querySelector("h2")), "Start a blank resume?");
  await unmount();
});

test("the body says the current resume will be cleared, and suggests exporting it first", async () => {
  const { container, unmount } = await renderDialog();
  const body = container.querySelector("h2 + p");
  assert.ok(body, "no body under the heading");
  assert.equal(
    textOf(body),
    "This clears the current resume from this browser, keeping only its accent colour. It can't be undone. Use Export JSON first if you want to keep a copy.",
  );
  await unmount();
});

test("the buttons read Cancel and Start blank, and Start blank is the red one", async () => {
  const { container, unmount } = await renderDialog();
  const buttons = [...container.querySelectorAll("button")];
  assert.deepEqual(buttons.map(textOf), ["Cancel", "Start blank"]);
  for (const button of buttons) {
    assert.equal(button.type, "button", `${textOf(button)} is not type="button"`);
  }
  const [cancel, startBlank] = buttons;
  assert.notEqual(cancel.parentElement, startBlank.parentElement, "Cancel is grouped with the action on the right");
  assert.ok(startBlank.classList.contains("bg-danger-strong"), "Start blank isn't red");
  assert.ok(startBlank.classList.contains("text-paper"), "Start blank's label isn't white");
  assert.equal(startBlank.querySelector("svg"), null);
  await unmount();
});

test("each button calls its own handler prop", async () => {
  const calls: string[] = [];
  const { container, unmount } = await renderDialog({
    onCancel: () => calls.push("cancel"),
    onConfirm: () => calls.push("confirm"),
  });
  const [cancel, startBlank] = container.querySelectorAll("button");
  await act(async () => cancel.click());
  assert.deepEqual(calls, ["cancel"]);
  await act(async () => startBlank.click());
  assert.deepEqual(calls, ["cancel", "confirm"]);
  await unmount();
});

test("builder-start-blank-dialog.tsx imports no store or navigation, touches no storage and adds no styles", () => {
  const source = readFileSync(join(import.meta.dirname, "builder-start-blank-dialog.tsx"), "utf8");
  const imports = [...source.matchAll(/from "([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(imports.filter((name) => !["lucide-react", "@/components/confirm-dialog"].includes(name)), []);
  assert.doesNotMatch(source, /localStorage|sessionStorage|indexedDB|document\.cookie|window\.location|history\.|fetch\(/);
  // Styles come from ConfirmDialog's exports; the only class is the icon's size, as in the delete dialog.
  assert.deepEqual([...source.matchAll(/className="([^"]*)"/g)].map((match) => match[1]), ["size-5"]);
  assert.doesNotMatch(source, /#[0-9a-fA-F]{3,8}\b|style=/);
});
