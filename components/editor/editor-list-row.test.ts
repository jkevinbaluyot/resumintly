import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { createElement, type FunctionComponent, type ReactNode } from "react";
import { closeDom, loadComponents, render } from "../test-dom.ts";

type ListRowProps = {
  itemName: string;
  children?: ReactNode;
};

const modules = await loadComponents([join(import.meta.dirname, "editor-list-row.tsx")]);
const ListRow = modules["editor-list-row"].ListRow as FunctionComponent<ListRowProps>;

after(closeDom);

const renderRow = () =>
  render(createElement("ul", null, createElement(ListRow, { itemName: "link 2" }, createElement("input", { "aria-label": "Content" }))));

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
