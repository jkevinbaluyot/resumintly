import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import { closeDom, loadComponents, render } from "../test-dom.ts";
import type { ListRowProps } from "./editor-list-row.tsx";

const modules = await loadComponents(["editor-list-row.tsx", "editor-drag-handle.tsx", "editor-move-buttons.tsx"].map((file) => join(import.meta.dirname, file)));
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

// The markup of renderRow() before rows could be dragged, which a row with no sortable binding keeps.
const plainRowMarkup =
  '<li class="flex items-center gap-2"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-grip-vertical size-4 shrink-0 text-subtle" aria-hidden="true"><circle cx="9" cy="12" r="1"></circle><circle cx="9" cy="5" r="1"></circle><circle cx="9" cy="19" r="1"></circle><circle cx="15" cy="12" r="1"></circle><circle cx="15" cy="5" r="1"></circle><circle cx="15" cy="19" r="1"></circle></svg>' +
  '<div class="min-w-0 flex-1"><input aria-label="Content"></div>' +
  '<div class="flex shrink-0 items-center gap-0.5">' +
  '<button type="button" aria-label="Move link 2 up" class="inline-flex size-6 items-center justify-center rounded-lg border border-subtle/40 text-muted hover:border-subtle hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-subtle/40 disabled:hover:text-muted"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-up size-3.5" aria-hidden="true"><path d="m18 15-6-6-6 6"></path></svg></button>' +
  '<button type="button" aria-label="Move link 2 down" class="inline-flex size-6 items-center justify-center rounded-lg border border-subtle/40 text-muted hover:border-subtle hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-subtle/40 disabled:hover:text-muted"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-down size-3.5" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg></button>' +
  '<button type="button" aria-label="Remove link 2" class="inline-flex size-6 items-center justify-center rounded-lg ml-2 border border-danger text-danger-strong hover:bg-danger/10"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x size-4" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg></button>' +
  "</div></li>";

test("a row with no sortable binding keeps the markup it had before rows could be dragged", async () => {
  const { container, unmount } = await renderRow();
  assert.equal(container.querySelector("ul")?.innerHTML, plainRowMarkup);
  await unmount();
});

test("a sortable row puts its grip in a named drag button and takes the list's ref, style and handle props", async () => {
  const refs: { row: Element | null; handle: Element | null } = { row: null, handle: null };
  const clicks: string[] = [];
  const { container, unmount } = await renderRow({
    sortable: {
      setNode: (node) => {
        refs.row = node;
      },
      style: { transform: "translate3d(0px, 12px, 0)" },
      setHandleNode: (node) => {
        refs.handle = node;
      },
      handleProps: { "aria-roledescription": "sortable", onClick: () => clicks.push("handle") },
    },
  });
  const row = container.querySelector("li");
  assert.ok(row, "the row is not a list item");
  assert.ok(refs.row === row, "the row's ref is not its list item");
  assert.equal(row.style.transform, "translate3d(0px, 12px, 0)");
  assert.equal(row.className, "flex items-center gap-2");
  const handle = row.querySelector("button");
  assert.ok(handle, "the row has no buttons");
  assert.ok(row.firstElementChild === handle, "the drag button is not the row's first child");
  assert.ok(refs.handle === handle, "the handle's ref is not the drag button");
  assert.equal(handle.type, "button");
  assert.equal(handle.getAttribute("aria-label"), "Drag link 2");
  assert.equal(handle.getAttribute("aria-roledescription"), "sortable");
  assert.ok(handle.classList.contains("touch-none"), `the drag button lets touch scroll: ${handle.className}`);
  assert.ok(handle.classList.contains("focus-visible:outline-2"), `the drag button has no focus ring: ${handle.className}`);
  // The grip looks as it did: the same svg, with the same classes.
  assert.equal(handle.children.length, 1);
  const grip = plainRowMarkup.slice(plainRowMarkup.indexOf("<svg"), plainRowMarkup.indexOf("</svg>") + "</svg>".length);
  assert.equal(handle.innerHTML, grip);
  await act(async () => handle.click());
  assert.deepEqual(clicks, ["handle"]);
  await unmount();
});

// The decorative accent line a row draws while a drag is over it, or null.
const dropLine = (row: Element) => row.querySelector(":scope > span.bg-accent");

for (const [side, edge] of [
  ["before", "-top-1"],
  ["after", "-bottom-1"],
] as const) {
  test(`a sortable row told the drop lands ${side} it draws a decorative accent line on that side`, async () => {
    const { container, unmount } = await renderRow({ sortable: { dropIndicator: side } });
    const row = container.querySelector("li");
    assert.ok(row, "the row is not a list item");
    // jsdom applies no styles, so the line is checked by its classes.
    assert.ok(row.classList.contains("relative"), `the row doesn't place the line: ${row.className}`);
    const line = dropLine(row);
    assert.ok(line, "the row draws no accent line");
    assert.equal(line.getAttribute("aria-hidden"), "true");
    // It starts at the content's left edge, past the 16px handle and 8px gap, and ends at the row's right edge.
    for (const name of ["absolute", "left-6", "right-0", "h-1", "rounded-full", edge]) {
      assert.ok(line.classList.contains(name), `the line has no ${name} class: ${line.className}`);
    }
    await unmount();
  });
}

test("a bullet row's drop line skips the row's focus padding on both sides", async () => {
  const { container, unmount } = await renderRow({ highlightFocus: true, sortable: { dropIndicator: "after" } });
  const row = container.querySelector("li");
  assert.ok(row, "the row is not a list item");
  const line = dropLine(row);
  assert.ok(line, "the row draws no accent line");
  // The row is padded 8px past its content, so the line starts 8px further in (handle, gap) and stops 8px short.
  for (const name of ["left-8", "right-2"]) {
    assert.ok(line.classList.contains(name), `the line has no ${name} class: ${line.className}`);
  }
  await unmount();
});

test("a sortable row with no drop side draws no line", async () => {
  const { container, unmount } = await renderRow({ sortable: { style: {} } });
  const row = container.querySelector("li");
  assert.ok(row, "the row is not a list item");
  assert.equal(dropLine(row), null, "the row draws a line with no drag over it");
  assert.equal(row.className, "flex items-center gap-2");
  await unmount();
});
