import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import { closeDom, loadComponents, render } from "../test-dom.ts";

type BuilderTab = "edit" | "preview";
const modules = await loadComponents([join(import.meta.dirname, "builder-tabs.tsx")]);
const BuilderTabs = modules["builder-tabs"].BuilderTabs as FunctionComponent<{
  selected: BuilderTab;
  onSelect: (tab: BuilderTab) => void;
}>;

after(closeDom);

const renderTabs = (selected: BuilderTab, onSelect: (tab: BuilderTab) => void = () => {}) =>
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

test("clicking a tab selects it", async () => {
  const calls: BuilderTab[] = [];
  const { container, unmount } = await renderTabs("edit", (tab) => calls.push(tab));
  await act(async () => tabs(container)[1].click());
  assert.deepEqual(calls, ["preview"]);
  await unmount();
});

test("arrow keys, Home and End select and focus the other tab", async () => {
  const cases: [BuilderTab, string, BuilderTab][] = [
    ["edit", "ArrowRight", "preview"],
    ["preview", "ArrowRight", "edit"],
    ["edit", "ArrowLeft", "preview"],
    ["preview", "ArrowLeft", "edit"],
    ["preview", "Home", "edit"],
    ["edit", "End", "preview"],
  ];
  for (const [from, key, to] of cases) {
    const calls: BuilderTab[] = [];
    const { container, unmount } = await renderTabs(from, (tab) => calls.push(tab));
    const [edit, preview] = tabs(container);
    const current = from === "edit" ? edit : preview;
    current.focus();
    await act(async () => {
      current.dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true }));
    });
    assert.deepEqual(calls, [to], `${key} from ${from}`);
    const target = to === "edit" ? edit : preview;
    assert.ok(document.activeElement === target, `${key} from ${from} does not focus the ${to} tab`);
    await unmount();
  }
});

test("other keys select nothing", async () => {
  const calls: BuilderTab[] = [];
  const { container, unmount } = await renderTabs("edit", (tab) => calls.push(tab));
  await act(async () => {
    tabs(container)[0].dispatchEvent(new window.KeyboardEvent("keydown", { key: "a", bubbles: true }));
  });
  assert.deepEqual(calls, []);
  await unmount();
});
