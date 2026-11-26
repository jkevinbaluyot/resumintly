import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import type { SortableListProps, SortableRowBinding } from "../../lib/editor-fixture.ts";
import { closeDom, loadComponents, render } from "../test-dom.ts";

const modules = await loadComponents(["builder-sortable-list", "builder-sortable-row"].map((name) => join(import.meta.dirname, `${name}.tsx`)));
const SortableList = modules["builder-sortable-list"].SortableList as FunctionComponent<SortableListProps>;

after(closeDom);

const ROW_HEIGHT = 40;

// A row as a card draws it: the binding's node and style on the <li>, its handle props on a button.
const renderRow = (id: string, index: number, { setNode, style, handleProps, setHandleNode }: SortableRowBinding) =>
  createElement(
    "li",
    { key: id, ref: setNode, style, "data-id": id },
    createElement("button", { ...handleProps, ref: setHandleNode, type: "button", "aria-label": `Drag row ${index + 1}` }),
  );

// Renders the list in a <ul> and gives each row a box, stacked top to bottom: jsdom lays nothing out.
const renderList = async (ids: readonly string[], onMove: SortableListProps["onMove"]) => {
  const rendered = await render(createElement("ul", null, createElement(SortableList, { ids, onMove, renderItem: renderRow })));
  rendered.container.querySelectorAll("li").forEach((row, index) => {
    const top = index * ROW_HEIGHT;
    row.getBoundingClientRect = () => new window.DOMRect(0, top, 200, ROW_HEIGHT);
  });
  return rendered;
};

// Drags the row's handle with the mouse from its middle to `toY`, then drops it there.
const mouseDrag = async (handle: Element, fromY: number, toY: number) => {
  await act(async () => {
    handle.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, button: 0, clientX: 100, clientY: fromY }));
  });
  await act(async () => {
    document.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 100, clientY: (fromY + toY) / 2 }));
    document.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 100, clientY: toY }));
  });
  await act(async () => {
    document.dispatchEvent(new window.MouseEvent("mouseup", { bubbles: true, button: 0, clientX: 100, clientY: toY }));
  });
};

test("it renders a row for each id, in order, with a drag handle", async () => {
  const { container } = await renderList(["a", "b", "c"], () => {});
  const rows = [...container.querySelectorAll("li")].map((row) => row.getAttribute("data-id"));
  assert.deepEqual(rows, ["a", "b", "c"]);
  assert.equal(container.querySelectorAll('button[aria-label^="Drag row"]').length, 3, "not every row has a handle");
});

test("dragging the first row's handle with the mouse onto the third row moves it from 0 to 2", async () => {
  const moves: [number, number][] = [];
  const { container } = await renderList(["a", "b", "c"], (from, to) => void moves.push([from, to]));
  const handle = container.querySelector('button[aria-label="Drag row 1"]');
  assert.ok(handle, "the first row has no handle");

  await mouseDrag(handle, ROW_HEIGHT / 2, 2 * ROW_HEIGHT + ROW_HEIGHT / 2);

  assert.deepEqual(moves, [[0, 2]], "the drop didn't report the move");
});

test("dragging the third row's handle with the mouse onto the second row moves it from 2 to 1", async () => {
  const moves: [number, number][] = [];
  const { container } = await renderList(["a", "b", "c"], (from, to) => void moves.push([from, to]));
  const handle = container.querySelector('button[aria-label="Drag row 3"]');
  assert.ok(handle, "the third row has no handle");

  await mouseDrag(handle, 2 * ROW_HEIGHT + ROW_HEIGHT / 2, ROW_HEIGHT + ROW_HEIGHT / 2);

  assert.deepEqual(moves, [[2, 1]], "the drop didn't report the move");
});

test("dropping a row back on its own place reports no move", async () => {
  const moves: [number, number][] = [];
  const { container } = await renderList(["a", "b"], (from, to) => void moves.push([from, to]));
  const handle = container.querySelector('button[aria-label="Drag row 1"]');
  assert.ok(handle, "the first row has no handle");

  await mouseDrag(handle, ROW_HEIGHT / 2, ROW_HEIGHT / 2 + 5);

  assert.deepEqual(moves, [], "a drop in place reported a move");
});
