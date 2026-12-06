import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import { closeDom, loadComponents, render } from "../test-dom.ts";
import type { BuilderTab, BuilderTabsProps } from "./builder-tabs.tsx";

type Selection = Parameters<BuilderTabsProps["onSelect"]>;
const modules = await loadComponents([join(import.meta.dirname, "builder-tabs.tsx")]);
const BuilderTabs = modules["builder-tabs"].BuilderTabs as FunctionComponent<BuilderTabsProps>;

after(closeDom);

const renderTabs = (selected: BuilderTab, onSelect: BuilderTabsProps["onSelect"] = () => {}) =>
  render(createElement(BuilderTabs, { selected, onSelect }));

const tabs = (container: HTMLElement) => [...container.querySelectorAll<HTMLButtonElement>('[role="tab"]')];

test("a named tablist holds the Edit and Preview tabs, controlling the Editor and Preview panels", async () => {
  const { container, unmount } = await renderTabs("edit");
  const list = container.querySelector('[role="tablist"]');
  assert.ok(list, "no tablist");
  assert.ok(list.getAttribute("aria-label"), "the tablist has no name");
  assert.deepEqual(
    tabs(container).map((tab) => tab.textContent),
    ["Edit", "Preview"],
  );
  for (const tab of tabs(container)) {
    assert.ok(list.contains(tab), `${tab.textContent} is outside the tablist`);
    assert.equal(tab.tagName, "BUTTON");
    assert.equal(tab.type, "button", `${tab.textContent} is not type="button"`);
    assert.ok(tab.id, `${tab.textContent} has no id`);
  }
  assert.deepEqual(
    tabs(container).map((tab) => tab.getAttribute("aria-controls")),
    ["builder-editor-panel", "builder-preview-panel"],
  );
  await unmount();
});

test("only the selected tab is aria-selected and in the tab order", async () => {
  for (const selected of ["edit", "preview"] as const) {
    const { container, unmount } = await renderTabs(selected);
    const [edit, preview] = tabs(container);
    assert.equal(edit.getAttribute("aria-selected"), String(selected === "edit"));
    assert.equal(preview.getAttribute("aria-selected"), String(selected === "preview"));
    assert.equal(edit.tabIndex, selected === "edit" ? 0 : -1);
    assert.equal(preview.tabIndex, selected === "preview" ? 0 : -1);
    await unmount();
  }
});

test("clicking a tab selects it, by click", async () => {
  const calls: Selection[] = [];
  const { container, unmount } = await renderTabs("edit", (...call) => calls.push(call));
  await act(async () => tabs(container)[1].click());
  assert.deepEqual(calls, [["preview", "click"]]);
  await unmount();
});

test("arrow keys, Home and End select and focus the other tab, by key", async () => {
  const cases: [BuilderTab, string, BuilderTab][] = [
    ["edit", "ArrowRight", "preview"],
    ["preview", "ArrowRight", "edit"],
    ["edit", "ArrowLeft", "preview"],
    ["preview", "ArrowLeft", "edit"],
    ["preview", "Home", "edit"],
    ["edit", "End", "preview"],
  ];
  for (const [from, key, to] of cases) {
    const calls: Selection[] = [];
    const { container, unmount } = await renderTabs(from, (...call) => calls.push(call));
    const [edit, preview] = tabs(container);
    const current = from === "edit" ? edit : preview;
    current.focus();
    await act(async () => {
      current.dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true }));
    });
    assert.deepEqual(calls, [[to, "key"]], `${key} from ${from}`);
    const target = to === "edit" ? edit : preview;
    assert.ok(document.activeElement === target, `${key} from ${from} does not focus the ${to} tab`);
    await unmount();
  }
});

test("other keys select nothing", async () => {
  const calls: Selection[] = [];
  const { container, unmount } = await renderTabs("edit", (...call) => calls.push(call));
  await act(async () => {
    tabs(container)[0].dispatchEvent(new window.KeyboardEvent("keydown", { key: "a", bubbles: true }));
  });
  assert.deepEqual(calls, []);
  await unmount();
});

test("arrow keys with Alt, Ctrl or Meta are left to the browser", async () => {
  for (const modifier of ["altKey", "ctrlKey", "metaKey"]) {
    const calls: Selection[] = [];
    const { container, unmount } = await renderTabs("preview", (...call) => calls.push(call));
    const event = new window.KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true, [modifier]: true });
    await act(async () => {
      tabs(container)[1].dispatchEvent(event);
    });
    assert.deepEqual(calls, [], `${modifier}+ArrowLeft selected a tab`);
    assert.equal(event.defaultPrevented, false, `${modifier}+ArrowLeft was prevented`);
    await unmount();
  }
});

test("each tab shows a focus ring when focused from the keyboard", async () => {
  const { container, unmount } = await renderTabs("edit");
  for (const tab of tabs(container)) {
    assert.ok(tab.classList.contains("focus-visible:outline-2"), `${tab.textContent} has no focus ring`);
  }
  await unmount();
});

test("the tabs sit in a bordered, rounded pill on the dot grid, the selected one filled dark teal", async () => {
  const { container, unmount } = await renderTabs("preview");
  const list = container.querySelector<HTMLElement>('[role="tablist"]');
  assert.ok(list, "no tablist");
  assert.ok(list.classList.contains("bg-dot-grid"), "the tabs aren't on the dot grid");
  const [edit, preview] = tabs(container);
  const pill = preview.parentElement;
  assert.ok(pill && pill !== list && pill.contains(edit), "the tabs share no pill inside the tablist");
  for (const name of ["border", "border-border", "rounded-2xl"]) {
    assert.ok(pill.classList.contains(name), `the pill has no ${name}`);
  }
  for (const name of ["bg-accent-foreground", "text-accent"]) {
    assert.ok(preview.classList.contains(name), `the selected tab has no ${name}`);
  }
  assert.ok(edit.classList.contains("text-muted"), "the unselected tab text isn't muted");
  assert.ok(!edit.classList.contains("bg-accent-foreground"), "the unselected tab is filled");
  await unmount();
});
