import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import { entryListFixtures, type EntryRow } from "../../lib/editor-fixture.ts";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";
import type { EntryListRowProps } from "./editor-entry-row.tsx";

const modules = await loadComponents(["editor-entry-row.tsx", "editor-move-buttons.tsx"].map((file) => join(import.meta.dirname, file)));
const EntryListRow = modules["editor-entry-row"].EntryListRow as FunctionComponent<EntryListRowProps>;

after(closeDom);

const noop = () => {};
const [brightline] = entryListFixtures.fourRows.slice(1);

const renderRow = (row: EntryRow = brightline, events: Partial<Omit<EntryListRowProps, "row">> = {}) =>
  render(createElement("ul", null, createElement(EntryListRow, { row, onExpand: noop, onMove: noop, ...events })));

const rowOf = (container: HTMLElement) => {
  const row = container.querySelector("li");
  assert.ok(row, "the row is not a list item");
  return row;
};

test("the row shows a decorative drag handle, the primary text, then the dates", async () => {
  const { container, unmount } = await renderRow();
  const row = rowOf(container);
  const handle = row.querySelector("svg.lucide-grip-vertical");
  assert.ok(handle, "the row has no drag handle");
  assert.equal(handle.getAttribute("aria-hidden"), "true");
  assert.equal(handle.closest("button"), null, "the handle is a button, a keyboard stop that does nothing");
  assert.equal(textOf(row), "Brightline Studio · Software EngineerJun 2019 – Feb 2022", "the row shows more than its two texts");
  const [primary, secondary] = [...row.querySelectorAll("span")];
  assert.equal(textOf(primary), "Brightline Studio · Software Engineer");
  assert.equal(textOf(secondary), "Jun 2019 – Feb 2022");
  assert.ok(handle.compareDocumentPosition(primary) & window.Node.DOCUMENT_POSITION_FOLLOWING, "the handle is not before the text");
  assert.equal(row.querySelector("input"), null, "the collapsed row has an input");
  await unmount();
});

test("the row ends with up, down and the expand chevron, named by the company", async () => {
  const { container, unmount } = await renderRow();
  const buttons = [...rowOf(container).querySelectorAll("button")];
  assert.deepEqual(
    buttons.map((button) => button.getAttribute("aria-label")),
    ["Move Brightline Studio up", "Move Brightline Studio down", "Expand Brightline Studio"],
  );
  assert.equal(buttons[2].getAttribute("aria-expanded"), "false");
  assert.ok(buttons[2].querySelector("svg.lucide-chevron-down"), "the expand button has no chevron");
  for (const icon of rowOf(container).querySelectorAll("svg")) assert.equal(icon.getAttribute("aria-hidden"), "true");
  await unmount();
});

test("the buttons call onMove and onExpand", async () => {
  const calls: unknown[] = [];
  const { container, unmount } = await renderRow(brightline, {
    onMove: (direction) => calls.push(direction),
    onExpand: () => calls.push("expand"),
  });
  for (const button of rowOf(container).querySelectorAll("button")) await act(async () => button.click());
  assert.deepEqual(calls, ["up", "down", "expand"]);
  await unmount();
});

test("a row with no name is called an untitled entry", async () => {
  const { container, unmount } = await renderRow({ id: "blank", primary: "", secondary: "", name: " " });
  assert.equal(rowOf(container).querySelectorAll("button")[2].getAttribute("aria-label"), "Expand untitled entry");
  await unmount();
});
