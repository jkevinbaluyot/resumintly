import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import { entryListFixtures } from "../../lib/editor-fixture.ts";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";
import type { EntryListProps } from "./editor-entry-list.tsx";

const modules = await loadComponents(
  ["editor-entry-list.tsx", "editor-entry-row.tsx", "editor-move-buttons.tsx", "editor-add-button.tsx"].map((file) =>
    join(import.meta.dirname, file),
  ),
);
const EntryList = modules["editor-entry-list"].EntryList as FunctionComponent<EntryListProps>;

after(closeDom);

const noop = () => {};

const renderList = (props: Partial<EntryListProps> = {}) =>
  render(
    createElement(EntryList, {
      rows: entryListFixtures.fourRows,
      addLabel: "Add experience",
      onExpand: noop,
      onMove: noop,
      onAdd: noop,
      ...props,
    }),
  );

test("the list shows a row per entry, in order, then the add button", async () => {
  const { container, unmount } = await renderList();
  assert.deepEqual(
    [...container.querySelectorAll("li")].map((row) => [...row.querySelectorAll("span")].map((text) => textOf(text))),
    [
      ["Northwind Labs · Senior Frontend Engineer", "Mar 2022 – Present"],
      ["Brightline Studio · Software Engineer", "Jun 2019 – Feb 2022"],
      ["Kalye Digital · Junior Web Developer", "Jul 2018 – May 2019"],
      ["Freelance · Web Developer", "Jan 2017 – Jun 2018"],
    ],
  );
  const add = [...container.querySelectorAll("button")].at(-1);
  assert.ok(add, "the list has no buttons");
  assert.equal(textOf(add), "Add experience");
  assert.equal(add.closest("ul"), null, "the add button is inside the list");
  const list = container.querySelector("ul");
  assert.ok(list, "the rows are not in a list");
  assert.ok(list.compareDocumentPosition(add) & window.Node.DOCUMENT_POSITION_FOLLOWING, "the add button is not after the rows");
  await unmount();
});

test("each row reports its own id to onMove and onExpand, and the add button calls onAdd", async () => {
  const calls: unknown[][] = [];
  const { container, unmount } = await renderList({
    rows: entryListFixtures.fourRows.slice(0, 2),
    onMove: (id, direction) => calls.push(["move", id, direction]),
    onExpand: (id) => calls.push(["expand", id]),
    onAdd: () => calls.push(["add"]),
  });
  for (const button of container.querySelectorAll("button")) await act(async () => button.click());
  assert.deepEqual(calls, [
    ["move", "experience-northwind", "up"],
    ["move", "experience-northwind", "down"],
    ["expand", "experience-northwind"],
    ["move", "experience-brightline", "up"],
    ["move", "experience-brightline", "down"],
    ["expand", "experience-brightline"],
    ["add"],
  ]);
  await unmount();
});

test("the row whose id is expandedId shows the expanded slot instead", async () => {
  const { container, unmount } = await renderList({
    expandedId: "experience-brightline",
    expandedSlot: createElement("form", { "aria-label": "Brightline form" }),
  });
  const rows = [...container.querySelectorAll("li")];
  assert.equal(rows.length, 4);
  assert.ok(rows[1].querySelector('form[aria-label="Brightline form"]'), "the expanded row doesn't show the slot");
  assert.equal(textOf(rows[1]), "");
  assert.equal(container.querySelector('[aria-label="Expand Brightline Studio · Software Engineer"]'), null, "the expanded row still shows collapsed");
  assert.ok(container.querySelector('[aria-label="Expand Northwind Labs · Senior Frontend Engineer"]'), "another row didn't stay collapsed");
  await unmount();
});

test("an expandedId with no slot leaves its row collapsed, not empty", async () => {
  const { container, unmount } = await renderList({ expandedId: "experience-brightline" });
  const rows = [...container.querySelectorAll("li")];
  assert.equal(rows.length, 4);
  assert.ok(rows[1].querySelector('[aria-label="Expand Brightline Studio · Software Engineer"]'), "the row without a slot isn't collapsed");
  await unmount();
});

test("with no rows, the list shows only the add button", async () => {
  const { container, unmount } = await renderList({ rows: entryListFixtures.empty });
  assert.equal(container.querySelector("ul"), null);
  assert.deepEqual([...container.querySelectorAll("button")].map((button) => textOf(button)), ["Add experience"]);
  await unmount();
});
