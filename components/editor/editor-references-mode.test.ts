import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import type { ReferencesMode } from "../../lib/resume-schema.ts";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";
import type { ReferencesModeControlProps } from "./editor-references-mode.tsx";

const modules = await loadComponents([join(import.meta.dirname, "editor-references-mode.tsx")]);
const ReferencesModeControl = modules["editor-references-mode"].ReferencesModeControl as FunctionComponent<ReferencesModeControlProps>;

after(closeDom);

const renderControl = (props: Partial<ReferencesModeControlProps> = {}) =>
  render(createElement(ReferencesModeControl, { mode: "full", onModeChange: () => {}, ...props }));

const radiosOf = (container: HTMLElement) => [...container.querySelectorAll<HTMLButtonElement>('[role="radio"]')];

const pressKey = (target: HTMLElement, key: string, modifiers: KeyboardEventInit = {}) =>
  act(async () => {
    target.dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...modifiers }));
  });

test("the control is a named radio group with \"Show entries\" and \"\\\"Available upon request\\\"\", in order", async () => {
  const { container, unmount } = await renderControl();
  const group = container.querySelector('[role="radiogroup"]');
  assert.ok(group, "there is no radio group");
  assert.equal(group.getAttribute("aria-label"), "References mode");
  const radios = radiosOf(container);
  assert.deepEqual(
    radios.map((radio) => [radio.tagName, textOf(radio)]),
    [
      ["BUTTON", "Show entries"],
      ["BUTTON", '"Available upon request"'],
    ],
  );
  await unmount();
});

test("in full mode, \"Show entries\" is checked and the only radio in the tab order", async () => {
  const { container, unmount } = await renderControl();
  assert.deepEqual(
    radiosOf(container).map((radio) => [radio.getAttribute("aria-checked"), radio.tabIndex]),
    [
      ["true", 0],
      ["false", -1],
    ],
  );
  await unmount();
});

test("on request, \"Available upon request\" is checked and the only radio in the tab order", async () => {
  const { container, unmount } = await renderControl({ mode: "onRequest" });
  assert.deepEqual(
    radiosOf(container).map((radio) => [radio.getAttribute("aria-checked"), radio.tabIndex]),
    [
      ["false", -1],
      ["true", 0],
    ],
  );
  await unmount();
});

test("clicking an option calls onModeChange with its mode", async () => {
  const calls: ReferencesMode[] = [];
  const { container, unmount } = await renderControl({ onModeChange: (mode) => calls.push(mode) });
  for (const radio of radiosOf(container).reverse()) await act(async () => radio.click());
  assert.deepEqual(calls, ["onRequest", "full"]);
  await unmount();
});

test("the arrow keys pick the next or previous option, wrapping, and move focus to it", async () => {
  const calls: ReferencesMode[] = [];
  const { container, unmount } = await renderControl({ onModeChange: (mode) => calls.push(mode) });
  const [full, onRequest] = radiosOf(container);
  full.focus();
  await pressKey(full, "ArrowRight");
  assert.equal(document.activeElement, onRequest);
  await pressKey(onRequest, "ArrowDown");
  assert.equal(document.activeElement, full);
  await pressKey(full, "ArrowLeft");
  assert.equal(document.activeElement, onRequest);
  await pressKey(onRequest, "ArrowUp");
  assert.equal(document.activeElement, full);
  await pressKey(full, "Tab");
  assert.deepEqual(calls, ["onRequest", "full", "onRequest", "full"]);
  await unmount();
});

test("arrow keys with Alt, Ctrl, Meta or Shift held leave the mode, the focus and the default action alone", async () => {
  const calls: ReferencesMode[] = [];
  const { container, unmount } = await renderControl({ onModeChange: (mode) => calls.push(mode) });
  const [full] = radiosOf(container);
  full.focus();
  for (const modifier of ["altKey", "ctrlKey", "metaKey", "shiftKey"] as const) {
    let prevented = false;
    full.addEventListener("keydown", (event) => (prevented = event.defaultPrevented), { once: true });
    await pressKey(full, "ArrowLeft", { [modifier]: true });
    assert.equal(prevented, false, `${modifier}+ArrowLeft was prevented`);
  }
  assert.equal(document.activeElement, full);
  assert.deepEqual(calls, []);
  await unmount();
});
