import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import { closeDom, loadComponents, render } from "../test-dom.ts";
import type { ListRowProps } from "./editor-list-row.tsx";

const modules = await loadComponents(["editor-list-row.tsx", "editor-move-buttons.tsx"].map((file) => join(import.meta.dirname, file)));
// Without children in its props, as createElement takes them as its own argument.
const ListRow = modules["editor-list-row"].ListRow as FunctionComponent<Omit<ListRowProps, "children">>;

after(closeDom);

const noop = () => {};

const renderRow = (events: Partial<Omit<ListRowProps, "children">> = {}) =>
  render(
    createElement(
      "ul",
      null,
      createElement(
        ListRow,
        { itemName: "link 2", onMoveUp: noop, onMoveDown: noop, onRemove: noop, ...events },
        createElement("input", { "aria-label": "Content" }),
      ),
    ),
  );

test("the move and remove buttons call their handler props", async () => {
  const calls: string[] = [];
  const { container, unmount } = await renderRow({
    onMoveUp: () => calls.push("up"),
    onMoveDown: () => calls.push("down"),
    onRemove: () => calls.push("remove"),
  });
  for (const button of container.querySelectorAll("button")) {
    await act(async () => button.click());
  }
  assert.deepEqual(calls, ["up", "down", "remove"]);
  await unmount();
});

test("the row shows a decorative drag handle, then its content, then up, down and remove", async () => {
  const { container, unmount } = await renderRow();
  const row = container.querySelector("li");
  assert.ok(row, "the row is not a list item");
  const handle = row.querySelector("svg.lucide-grip-vertical");
  assert.ok(handle, "the row has no drag handle");
  assert.equal(handle.getAttribute("aria-hidden"), "true");
  assert.equal(handle.closest("button"), null, "the handle is a button, a keyboard stop that does nothing");
  const content = row.querySelector("input");
  assert.ok(content, "the row doesn't show its content");
  assert.ok(handle.compareDocumentPosition(content) & window.Node.DOCUMENT_POSITION_FOLLOWING, "the handle is not before the content");
  const buttons = [...row.querySelectorAll("button")];
  assert.ok(content.compareDocumentPosition(buttons[0]) & window.Node.DOCUMENT_POSITION_FOLLOWING, "the buttons are not after the content");
  assert.deepEqual(
    buttons.map((button) => button.getAttribute("aria-label")),
    ["Move link 2 up", "Move link 2 down", "Remove link 2"],
  );
  for (const button of buttons) {
    assert.equal(button.type, "button", `${button.getAttribute("aria-label")} is not type="button"`);
    assert.equal(button.disabled, false, `${button.getAttribute("aria-label")} is disabled`);
  }
  const [up, down, remove] = buttons;
  assert.ok(up.querySelector("svg.lucide-chevron-up"), "Move up has no chevron");
  assert.ok(down.querySelector("svg.lucide-chevron-down"), "Move down has no chevron");
  assert.ok(remove.querySelector("svg.lucide-x"), "Remove has no ×");
  await unmount();
});

test("a row that highlights focus tints itself while its input has focus", async () => {
  const { container, unmount } = await renderRow({ highlightFocus: true });
  const row = container.querySelector("li");
  assert.ok(row, "the row is not a list item");
  // jsdom applies no styles, so the focus tint is checked by its classes.
  for (const name of ["flex", "items-center", "gap-2", "rounded-xl", "has-[input:focus]:bg-border/60"]) {
    assert.ok(row.classList.contains(name), `the row has no ${name} class: ${row.className}`);
  }
  await unmount();
});

test("by default a row has no focus tint", async () => {
  const { container, unmount } = await renderRow();
  assert.equal(container.querySelector("li")?.className, "flex items-center gap-2");
  await unmount();
});
