import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import { entryListFixtures, type EntryRow } from "../../lib/editor-fixture.ts";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";
import type { EntryListRowProps } from "./editor-entry-row.tsx";

const modules = await loadComponents(["editor-entry-row.tsx", "editor-drag-handle.tsx", "editor-move-buttons.tsx"].map((file) => join(import.meta.dirname, file)));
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

test("the row ends with up, down and the expand chevron, named by its text", async () => {
  const { container, unmount } = await renderRow();
  const buttons = [...rowOf(container).querySelectorAll("button")];
  assert.deepEqual(
    buttons.map((button) => button.getAttribute("aria-label")),
    ["Move Brightline Studio · Software Engineer up", "Move Brightline Studio · Software Engineer down", "Expand Brightline Studio · Software Engineer"],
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

test("a long primary text truncates with an ellipsis, keeps its full text on hover, and leaves the dates whole", async () => {
  const [long] = entryListFixtures.longName;
  const { container, unmount } = await renderRow(long);
  const [primary, secondary] = [...rowOf(container).querySelectorAll("span")];
  assert.equal(textOf(primary), long.primary);
  assert.equal(primary.getAttribute("title"), long.primary, "the truncated text can't be read in full");
  // truncate = overflow hidden + text-overflow ellipsis + nowrap; min-w-0 lets it shrink below its text.
  for (const name of ["truncate", "min-w-0", "flex-1"]) assert.ok(primary.classList.contains(name), `the primary text lacks ${name}`);
  assert.equal(textOf(secondary), "Jun 2014 – Apr 2018");
  assert.ok(secondary.classList.contains("shrink-0"), "the dates can shrink, so they'd be cut");
  assert.ok(!secondary.classList.contains("truncate"), "the dates truncate");
  await unmount();
});

test("a row with no name is called an untitled entry", async () => {
  const { container, unmount } = await renderRow({ id: "blank", primary: "", secondary: "", name: " " });
  assert.equal(rowOf(container).querySelectorAll("button")[2].getAttribute("aria-label"), "Expand untitled entry");
  await unmount();
});

test("a row with no text shows \"Untitled entry\", so it can be told apart on screen", async () => {
  const { container, unmount } = await renderRow({ id: "blank", primary: "", secondary: "", name: "" });
  const [primary] = [...rowOf(container).querySelectorAll("span")];
  assert.equal(textOf(primary), "Untitled entry");
  assert.ok(primary.classList.contains("text-muted"), "the placeholder looks like real text");
  await unmount();
});

test("a sortable row puts its grip in a named drag button and takes the list's ref, style and handle props", async () => {
  const plain = await renderRow();
  const plainMarkup = rowOf(plain.container).outerHTML;
  await plain.unmount();

  const refs: { row: Element | null; handle: Element | null } = { row: null, handle: null };
  const { container, unmount } = await renderRow(brightline, {
    sortable: {
      setNode: (node) => {
        refs.row = node;
      },
      style: { transform: "translate3d(0px, 12px, 0)" },
      setHandleNode: (node) => {
        refs.handle = node;
      },
      handleProps: { "aria-roledescription": "sortable" },
    },
  });
  const row = rowOf(container);
  assert.ok(refs.row === row, "the row's ref is not its list item");
  assert.equal(row.style.transform, "translate3d(0px, 12px, 0)");
  const handle = row.firstElementChild;
  assert.ok(handle instanceof window.HTMLButtonElement, "the grip is not a button");
  assert.ok(refs.handle === handle, "the handle's ref is not the drag button");
  assert.equal(handle.type, "button");
  assert.equal(handle.getAttribute("aria-label"), "Drag Brightline Studio · Software Engineer");
  assert.equal(handle.getAttribute("aria-roledescription"), "sortable");
  assert.ok(handle.classList.contains("touch-none"), `the drag button lets touch scroll: ${handle.className}`);
  // Unwrapped and without its transform, the row is the plain row.
  const clone = row.cloneNode(true);
  assert.ok(clone instanceof window.HTMLLIElement);
  clone.removeAttribute("style");
  const button = clone.firstElementChild;
  assert.ok(button, "the row is empty");
  button.replaceWith(...button.childNodes);
  assert.equal(clone.outerHTML, plainMarkup, "the row's content changed");
  await unmount();
});

test("moveUpDisabled and moveDownDisabled disable the row's up and down buttons", async () => {
  const { container, unmount } = await renderRow(brightline, { moveUpDisabled: true, moveDownDisabled: true });
  const [up, down, expand] = [...rowOf(container).querySelectorAll("button")];
  assert.ok(up.disabled && down.disabled, "an end row can still move past the end");
  assert.ok(!expand.disabled, "the chevron is disabled");
  await unmount();
});
