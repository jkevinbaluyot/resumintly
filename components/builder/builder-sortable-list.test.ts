import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import type { SortableListProps, SortableRowBinding } from "../../lib/editor-fixture.ts";
import { closeDom, loadComponents, render } from "../test-dom.ts";

const modules = await loadComponents(["builder-sortable-list", "builder-sortable-row"].map((name) => join(import.meta.dirname, `${name}.tsx`)));
const SortableList = modules["builder-sortable-list"].SortableList as FunctionComponent<
  SortableListProps & { itemName?: string; dropIndicator?: boolean }
>;

after(closeDom);

const ROW_HEIGHT = 40;

// A row as a card draws it: the binding's node and style on the <li>, its handle props on a button,
// and the side of its drop line, if any, in an attribute.
const renderRow = (id: string, index: number, { setNode, style, handleProps, setHandleNode, dropIndicator }: SortableRowBinding) =>
  createElement(
    "li",
    { key: id, ref: setNode, style, "data-id": id, "data-drop-indicator": dropIndicator },
    createElement("button", { ...handleProps, ref: setHandleNode, type: "button", "aria-label": `Drag row ${index + 1}` }),
  );

const LIST_CLASS = "flex flex-col gap-2";

// Renders the list, which draws its own <ul>, and gives each row a box, stacked top to bottom: jsdom lays nothing out.
const renderList = async (ids: readonly string[], onMove: SortableListProps["onMove"]) => {
  const rendered = await render(createElement(SortableList, { ids, onMove, renderItem: renderRow, listClassName: LIST_CLASS }));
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

test("it draws the rows in a <ul> with the given class, and keeps dnd-kit's live region and instructions out of it", async () => {
  const { container } = await renderList(["a", "b", "c"], () => {});
  const list = container.querySelector("ul");
  assert.ok(list, "the list draws no <ul>");
  assert.equal(list.className, LIST_CLASS);
  assert.equal(list.querySelectorAll(":scope > li").length, 3, "the rows are not the <ul>'s items");
  const strays = [...container.querySelectorAll("ul > :not(li)")].map((child) => child.outerHTML);
  assert.deepEqual(strays, [], "the <ul> has children that are not <li>");
  const liveRegion = document.querySelector('[id^="DndLiveRegion"][role="status"]');
  assert.ok(liveRegion, "the list has no live region");
  assert.ok(!list.contains(liveRegion), "the live region is inside the <ul>");
  const instructions = document.getElementById(list.querySelector("button")?.getAttribute("aria-describedby") ?? "");
  assert.ok(instructions, "the list has no keyboard instructions");
  assert.ok(!list.contains(instructions), "the keyboard instructions are inside the <ul>");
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

// Presses a key on `target` as the keyboard would: dnd-kit reads the key's code.
const press = async (target: EventTarget, code: string) => {
  await act(async () => {
    target.dispatchEvent(new window.KeyboardEvent("keydown", { bubbles: true, cancelable: true, code, key: code === "Space" ? " " : code }));
  });
};

test("picking up the first row's handle with Space, pressing ArrowDown twice and dropping with Space moves it from 0 to 2", async () => {
  const moves: [number, number][] = [];
  const { container } = await renderList(["a", "b", "c"], (from, to) => void moves.push([from, to]));
  const handle = container.querySelector('button[aria-label="Drag row 1"]');
  assert.ok(handle instanceof window.HTMLButtonElement, "the first row has no handle");
  handle.focus();

  await press(handle, "Space");
  await press(handle, "ArrowDown");
  await press(handle, "ArrowDown");
  await press(handle, "Space");

  assert.deepEqual(moves, [[0, 2]], "the keyboard drop didn't report the move");
});

test("picking up the third row's handle with Space, pressing ArrowUp and dropping with Space moves it from 2 to 1", async () => {
  const moves: [number, number][] = [];
  const { container } = await renderList(["a", "b", "c"], (from, to) => void moves.push([from, to]));
  const handle = container.querySelector('button[aria-label="Drag row 3"]');
  assert.ok(handle instanceof window.HTMLButtonElement, "the third row has no handle");
  handle.focus();

  await press(handle, "Space");
  await press(handle, "ArrowUp");
  await press(handle, "Space");

  assert.deepEqual(moves, [[2, 1]], "the keyboard drop didn't report the move");
});

test("Escape puts a row picked up with the keyboard back and reports no move", async () => {
  const moves: [number, number][] = [];
  const { container } = await renderList(["a", "b", "c"], (from, to) => void moves.push([from, to]));
  const handle = container.querySelector('button[aria-label="Drag row 1"]');
  assert.ok(handle instanceof window.HTMLButtonElement, "the first row has no handle");
  handle.focus();

  await press(handle, "Space");
  await press(handle, "ArrowDown");
  await press(handle, "Escape");

  assert.deepEqual(moves, [], "a cancelled keyboard drag reported a move");
});

// A touch event with one finger at (100, y) on `target`. jsdom has TouchEvent but no Touch, so the touch lists
// hold plain points: dnd-kit reads only their coordinates. A lifted finger is in changedTouches, not touches.
const touchEvent = (type: string, target: EventTarget, y: number) => {
  const event = new window.TouchEvent(type, { bubbles: true, cancelable: true });
  const finger = { identifier: 0, target, clientX: 100, clientY: y };
  Object.defineProperty(event, "touches", { value: type === "touchend" ? [] : [finger] });
  Object.defineProperty(event, "changedTouches", { value: [finger] });
  return event;
};

// Drags the row's handle with a finger from its middle to `toY`, then lifts it there.
// Touch events go to the element the finger first touched, so they are all dispatched on the handle.
const touchDrag = async (handle: Element, fromY: number, toY: number) => {
  await act(async () => {
    handle.dispatchEvent(touchEvent("touchstart", handle, fromY));
  });
  await act(async () => {
    handle.dispatchEvent(touchEvent("touchmove", handle, (fromY + toY) / 2));
    handle.dispatchEvent(touchEvent("touchmove", handle, toY));
  });
  await act(async () => {
    handle.dispatchEvent(touchEvent("touchend", handle, toY));
  });
};

test("dragging the first row's handle with a finger onto the third row moves it from 0 to 2", async () => {
  const moves: [number, number][] = [];
  const { container } = await renderList(["a", "b", "c"], (from, to) => void moves.push([from, to]));
  const handle = container.querySelector('button[aria-label="Drag row 1"]');
  assert.ok(handle, "the first row has no handle");

  await touchDrag(handle, ROW_HEIGHT / 2, 2 * ROW_HEIGHT + ROW_HEIGHT / 2);

  assert.deepEqual(moves, [[0, 2]], "the touch drop didn't report the move");
});

test("dragging the third row's handle with a finger onto the second row moves it from 2 to 1", async () => {
  const moves: [number, number][] = [];
  const { container } = await renderList(["a", "b", "c"], (from, to) => void moves.push([from, to]));
  const handle = container.querySelector('button[aria-label="Drag row 3"]');
  assert.ok(handle, "the third row has no handle");

  await touchDrag(handle, 2 * ROW_HEIGHT + ROW_HEIGHT / 2, ROW_HEIGHT + ROW_HEIGHT / 2);

  assert.deepEqual(moves, [[2, 1]], "the touch drop didn't report the move");
});

// The text of the live region dnd-kit renders for the list, which a screen reader reads out as it changes.
const liveRegionText = () => {
  const region = document.querySelector('[id^="DndLiveRegion"][aria-live]');
  assert.ok(region, "the list has no live region");
  return region.textContent;
};

const renderLinkList = async (ids: readonly string[]) => {
  const rendered = await render(
    createElement(SortableList, { ids, onMove: () => {}, renderItem: renderRow, listClassName: LIST_CLASS, itemName: "link" }),
  );
  rendered.container.querySelectorAll("li").forEach((row, index) => {
    const top = index * ROW_HEIGHT;
    row.getBoundingClientRect = () => new window.DOMRect(0, top, 200, ROW_HEIGHT);
  });
  return rendered;
};

test("a keyboard pickup, each move and the drop are announced in the live region", async () => {
  const { container } = await renderLinkList(["a", "b", "c"]);
  const handle = container.querySelector('button[aria-label="Drag row 2"]');
  assert.ok(handle instanceof window.HTMLButtonElement, "the second row has no handle");
  handle.focus();

  await press(handle, "Space");
  assert.equal(liveRegionText(), "Picked up link 2 of 3.");
  await press(handle, "ArrowUp");
  assert.equal(liveRegionText(), "Moved link 2 to position 1 of 3.");
  await press(handle, "ArrowDown");
  assert.equal(liveRegionText(), "Link 2 is back at position 2 of 3.");
  await press(handle, "ArrowDown");
  assert.equal(liveRegionText(), "Moved link 2 to position 3 of 3.");
  await press(handle, "Space");
  assert.equal(liveRegionText(), "Dropped link 2 at position 3 of 3.");
});

test("cancelling a keyboard drag with Escape is announced in the live region", async () => {
  const { container } = await renderLinkList(["a", "b", "c"]);
  const handle = container.querySelector('button[aria-label="Drag row 1"]');
  assert.ok(handle instanceof window.HTMLButtonElement, "the first row has no handle");
  handle.focus();

  await press(handle, "Space");
  await press(handle, "ArrowDown");
  await press(handle, "Escape");

  assert.equal(liveRegionText(), "Cancelled. Link 1 stays at position 1 of 3.");
});

test("clicking a row's handle without moving it announces nothing and reports no move", async () => {
  const moves: [number, number][] = [];
  const { container } = await renderList(["a", "b"], (from, to) => void moves.push([from, to]));
  const handle = container.querySelector('button[aria-label="Drag row 1"]');
  assert.ok(handle, "the first row has no handle");

  await mouseDrag(handle, ROW_HEIGHT / 2, ROW_HEIGHT / 2);

  assert.deepEqual(moves, [], "a click reported a move");
  assert.equal(liveRegionText(), "", "a click on the handle was announced as a drag");
});

test("a row with an empty id is still drawn", async () => {
  const { container } = await renderList([""], () => {});
  assert.equal(container.querySelectorAll("li").length, 1, "the row with an empty id was dropped");
});

test("ids holding the null character are kept as they are", async () => {
  const { container } = await renderList(["a\u0000b", "c"], () => {});
  const rows = [...container.querySelectorAll("li")].map((row) => row.getAttribute("data-id"));
  assert.deepEqual(rows, ["a\u0000b", "c"]);
});

test("without an item name the rows are announced as items", async () => {
  const { container } = await renderList(["a", "b"], () => {});
  const handle = container.querySelector('button[aria-label="Drag row 1"]');
  assert.ok(handle instanceof window.HTMLButtonElement, "the first row has no handle");
  handle.focus();

  await press(handle, "Space");

  assert.equal(liveRegionText(), "Picked up item 1 of 2.");
});

test("the handle is described by instructions for the keyboard", async () => {
  const { container } = await renderList(["a", "b"], () => {});
  const handle = container.querySelector('button[aria-label="Drag row 1"]');
  assert.ok(handle, "the first row has no handle");
  const description = document.getElementById(handle.getAttribute("aria-describedby") ?? "");
  assert.ok(description, "the handle has no description");
  assert.match(description.textContent ?? "", /Space or Enter.*arrow keys.*Escape/);
});

// Renders the list with its drop line turned on, with each row's box stacked as in renderList.
const renderIndicatorList = async (ids: readonly string[]) => {
  const rendered = await render(
    createElement(SortableList, { ids, onMove: () => {}, renderItem: renderRow, listClassName: LIST_CLASS, dropIndicator: true }),
  );
  rendered.container.querySelectorAll("li").forEach((row, index) => {
    const top = index * ROW_HEIGHT;
    row.getBoundingClientRect = () => new window.DOMRect(0, top, 200, ROW_HEIGHT);
  });
  return rendered;
};

// Each row's drop line side, or null, in order.
const dropIndicators = (container: Element) =>
  [...container.querySelectorAll("li")].map((row) => row.getAttribute("data-drop-indicator"));

test("with the drop line on, dragging a row down marks the row it is over to drop after, and the other rows stay put", async () => {
  const { container } = await renderIndicatorList(["a", "b", "c", "d"]);
  const handle = container.querySelector('button[aria-label="Drag row 1"]');
  assert.ok(handle instanceof window.HTMLButtonElement, "the first row has no handle");
  handle.focus();

  await press(handle, "Space");
  assert.deepEqual(dropIndicators(container), [null, null, null, null], "a row shows a drop line on pickup");
  await press(handle, "ArrowDown");
  await press(handle, "ArrowDown");

  assert.deepEqual(dropIndicators(container), [null, null, "after", null]);
  const rows = [...container.querySelectorAll("li")];
  assert.equal(rows[0].style.background, "var(--color-surface)", "the dragged row lets the row under it show through");
  for (const row of rows.slice(1)) {
    assert.equal(row.style.transform, "", `row ${row.getAttribute("data-id")} moved out of the way`);
  }
  await press(handle, "Escape");
  assert.deepEqual(dropIndicators(container), [null, null, null, null], "the drop line stays after a cancel");
});

test("with the drop line on, dragging a row up marks the row it is over to drop before, until the drop", async () => {
  const { container } = await renderIndicatorList(["a", "b", "c"]);
  const handle = container.querySelector('button[aria-label="Drag row 3"]');
  assert.ok(handle instanceof window.HTMLButtonElement, "the third row has no handle");
  handle.focus();

  await press(handle, "Space");
  await press(handle, "ArrowUp");

  assert.deepEqual(dropIndicators(container), [null, "before", null]);
  const rows = [...container.querySelectorAll("li")];
  for (const row of rows.slice(0, 2)) {
    assert.equal(row.style.transform, "", `row ${row.getAttribute("data-id")} moved out of the way`);
  }
  await press(handle, "ArrowDown");
  assert.deepEqual(dropIndicators(container), [null, null, null], "a row shows a drop line with the dragged row back in place");
  await press(handle, "ArrowUp");
  await press(handle, "Space");
  assert.deepEqual(dropIndicators(container), [null, null, null], "the drop line stays after the drop");
});

test("without the drop line, the rows make room for the dragged row and none is marked", async () => {
  const { container } = await renderList(["a", "b", "c"], () => {});
  const handle = container.querySelector('button[aria-label="Drag row 1"]');
  assert.ok(handle instanceof window.HTMLButtonElement, "the first row has no handle");
  handle.focus();

  await press(handle, "Space");
  await press(handle, "ArrowDown");

  assert.deepEqual(dropIndicators(container), [null, null, null]);
  assert.match(container.querySelectorAll("li")[1].style.transform, /translate/, "the row under the dragged one didn't make room");
  assert.equal(container.querySelectorAll("li")[0].style.background, "", "the dragged row got a background without the drop line");
  await press(handle, "Escape");
});

test("with the drop line, rows of different widths side by side stay in place, unscaled, and a move reports its indexes", async () => {
  const moves: [number, number][] = [];
  const { container } = await render(
    createElement(SortableList, {
      ids: ["a", "b", "c"],
      onMove: (from, to) => moves.push([from, to]),
      renderItem: renderRow,
      listClassName: LIST_CLASS,
      dropIndicator: true,
    }),
  );
  // Side by side, as skill chips of different lengths on one line.
  const widths = [30, 90, 50];
  container.querySelectorAll("li").forEach((row, index) => {
    const left = widths.slice(0, index).reduce((sum, width) => sum + width + 6, 0);
    row.getBoundingClientRect = () => new window.DOMRect(left, 0, widths[index], ROW_HEIGHT);
  });
  const handle = container.querySelector('button[aria-label="Drag row 1"]');
  assert.ok(handle instanceof window.HTMLButtonElement, "the first row has no handle");
  handle.focus();

  await press(handle, "Space");
  await press(handle, "ArrowRight");

  const rows = [...container.querySelectorAll("li")];
  for (const row of rows.slice(1)) {
    assert.doesNotMatch(row.style.transform, /translate|scale/, `row ${row.dataset.id} moved or was resized during the drag`);
  }
  assert.equal(rows[1].dataset.dropIndicator, "after", "the row the drag is over isn't told the drop side");
  await press(handle, "Space");
  assert.deepEqual(moves, [[0, 1]]);
});

test("what the list is given as children follows the rows inside its <ul>", async () => {
  const { container } = await render(
    createElement(
      SortableList,
      { ids: ["a", "b"], onMove: () => {}, renderItem: renderRow, listClassName: LIST_CLASS },
      createElement("li", { "data-id": "trailing" }),
    ),
  );
  const items = [...(container.querySelector("ul")?.children ?? [])].map((item) => item.getAttribute("data-id"));
  assert.deepEqual(items, ["a", "b", "trailing"]);
});
