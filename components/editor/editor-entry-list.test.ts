import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, Fragment, useState, type FunctionComponent, type ReactNode } from "react";
import { entryListFixtures, type SortableListProps } from "../../lib/editor-fixture.ts";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";
import type { EntryListProps } from "./editor-entry-list.tsx";
import type { EntryTitleRowProps } from "./editor-entry-title-row.tsx";

const modules = await loadComponents(
  ["editor-entry-list.tsx", "editor-entry-row.tsx", "editor-open-entry.tsx", "editor-entry-title-row.tsx", "editor-drag-handle.tsx", "editor-move-buttons.tsx", "editor-add-button.tsx"].map(
    (file) => join(import.meta.dirname, file),
  ),
);
const EntryList = modules["editor-entry-list"].EntryList as FunctionComponent<EntryListProps>;
const EntryTitleRow = modules["editor-entry-title-row"].EntryTitleRow as FunctionComponent<EntryTitleRowProps>;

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

// The list with its expandedId held in state, as a card's container holds it. `setExpandedId`
// changes it as a chevron click would; `slot` draws the expanded row's form.
let setExpandedId: (id: string | undefined) => void = noop;
const renderStatefulList = (slot: (id: string) => ReactNode, initialId?: string, sortable?: EntryListProps["sortable"]) => {
  const StatefulList = () => {
    const [expandedId, setId] = useState(initialId);
    setExpandedId = setId;
    return createElement(EntryList, {
      rows: entryListFixtures.fourRows,
      addLabel: "Add experience",
      expandedId,
      expandedSlot: expandedId && slot(expandedId),
      onExpand: setId,
      onMove: noop,
      onAdd: noop,
      sortable,
    });
  };
  return render(createElement(StatefulList));
};

// A form whose first focusable control is a button, then a text field labelled after its row.
const formWithField = (id: string) =>
  createElement(
    "div",
    null,
    createElement("button", { type: "button" }, "Collapse"),
    createElement("input", { type: "hidden", name: "id" }),
    createElement("input", { "aria-label": `${id} field` }),
  );

// A form with no text field at all.
const formWithoutField = () => createElement("div", null, createElement("button", { type: "button", "aria-label": "Collapse form" }));

const field = (container: HTMLElement, id: string) => {
  const input = container.querySelector(`input[aria-label="${id} field"]`);
  assert.ok(input, `there is no field for ${id}`);
  return input;
};

const chevron = (container: HTMLElement, name: string) => {
  const button = container.querySelector(`button[aria-label="Expand ${name}"]`);
  assert.ok(button, `there is no chevron for ${name}`);
  return button;
};

test("expanding a row focuses its form's first text field", async () => {
  const { container, unmount } = await renderStatefulList(formWithField);
  await act(async () => (chevron(container, "Brightline Studio · Software Engineer") as HTMLButtonElement).click());
  assert.ok(document.activeElement === field(container, "experience-brightline"), "focus isn't on the form's text field");
  await unmount();
});

test("expanding another row focuses the new form's first text field", async () => {
  const { container, unmount } = await renderStatefulList(formWithField, "experience-brightline");
  await act(async () => setExpandedId("experience-kalye"));
  assert.ok(document.activeElement === field(container, "experience-kalye"), "focus isn't on the new form's field");
  await unmount();
});

test("collapsing a row focuses its own chevron, the first row's too", async () => {
  for (const [id, name] of [
    ["experience-northwind", "Northwind Labs · Senior Frontend Engineer"],
    ["experience-kalye", "Kalye Digital · Junior Web Developer"],
    ["experience-freelance", "Freelance · Web Developer"],
  ]) {
    const { container, unmount } = await renderStatefulList(formWithField, id);
    await act(async () => setExpandedId(undefined));
    assert.ok(document.activeElement === chevron(container, name), `focus isn't on ${name}'s chevron`);
    await unmount();
  }
});

test("a form with no text field gets focus on its first control", async () => {
  const { container, unmount } = await renderStatefulList(formWithoutField);
  await act(async () => setExpandedId("experience-kalye"));
  const button = container.querySelector('button[aria-label="Collapse form"]');
  assert.ok(button, "the form didn't open");
  assert.ok(document.activeElement === button, "focus isn't on the form's button");
  await unmount();
});

test("the first render takes no focus, even with a row expanded", async () => {
  const { unmount } = await renderStatefulList(formWithField, "experience-kalye");
  assert.ok(document.activeElement === document.body, "the list took focus on its first render");
  await unmount();
});

test("expanding the open row again leaves focus where it is", async () => {
  const { container, unmount } = await renderStatefulList(formWithField, "experience-kalye");
  const other = chevron(container, "Northwind Labs · Senior Frontend Engineer") as HTMLButtonElement;
  other.focus();
  await act(async () => setExpandedId("experience-kalye"));
  assert.ok(document.activeElement === other, "focus moved without the open row changing");
  await unmount();
});

test("an expandedId with no row takes no focus and leaves every row collapsed", async () => {
  const { container, unmount } = await renderStatefulList(formWithField);
  await act(async () => setExpandedId("experience-missing"));
  assert.equal(container.querySelectorAll('button[aria-label^="Expand "]').length, 4);
  assert.ok(document.activeElement === document.body, "focus moved for a row that doesn't exist");
  await unmount();
});

test("removing the open row focuses its own list's add button, not another list's with the same label", async () => {
  let removeOpenRow = noop;
  const RemovableList = () => {
    const [rows, setRows] = useState(entryListFixtures.fourRows);
    const [expandedId, setId] = useState<string | undefined>("experience-kalye");
    removeOpenRow = () => {
      setRows((current) => current.filter((row) => row.id !== expandedId));
      setId(undefined);
    };
    return createElement(EntryList, {
      rows,
      addLabel: "Add experience",
      expandedId,
      expandedSlot: expandedId && formWithField(expandedId),
      onExpand: setId,
      onMove: noop,
      onAdd: noop,
    });
  };
  // Drawn first, so a search of the whole document for the label would find this one.
  const other = await renderList();
  const { container, unmount } = await render(createElement(RemovableList));
  await act(async () => removeOpenRow());
  const add = [...container.querySelectorAll("button")].at(-1);
  assert.ok(add && textOf(add) === "Add experience", "the list has no add button");
  assert.ok(document.activeElement === add, "focus isn't on the list's own add button");
  await unmount();
  await other.unmount();
});

// Stands in for the dnd-kit list: it draws its own <ul> and renders every row in it with a binding of its own.
const standInList = () => {
  const received: { ids: readonly string[]; onMove: unknown; listClassName: string }[] = [];
  const rowRefs: (Element | null)[] = [];
  const handleRefs: (Element | null)[] = [];
  const List: FunctionComponent<SortableListProps> = ({ ids, onMove, renderItem, listClassName }) => {
    received.push({ ids, onMove, listClassName });
    return createElement(
      "ul",
      { className: listClassName },
      ids.map((id, index) =>
        createElement(
          Fragment,
          { key: id },
          renderItem(id, index, {
            setNode: (node) => {
              rowRefs[index] = node;
            },
            style: { transform: `translate3d(0px, ${index}px, 0)` },
            setHandleNode: (node) => {
              handleRefs[index] = node;
            },
            handleProps: { "aria-roledescription": "sortable" },
          }),
        ),
      ),
    );
  };
  return { List, received, rowRefs, handleRefs };
};

// A sortable row's markup without its transform and with its drag button unwrapped, to compare with the plain row.
const unwrapped = (row: Element) => {
  const clone = row.cloneNode(true);
  assert.ok(clone instanceof window.HTMLLIElement);
  clone.removeAttribute("style");
  const button = clone.querySelector('button[aria-label^="Drag "]');
  assert.ok(button, "the row has no drag button");
  button.replaceWith(...button.childNodes);
  // The ends' disabled buttons aside, the row is the plain list's row.
  for (const disabled of clone.querySelectorAll("button[disabled]")) disabled.removeAttribute("disabled");
  return clone.outerHTML;
};

test("a sortable list gets the row ids and its move handler, and hands each collapsed row its binding without changing it", async () => {
  const plain = await renderList();
  const plainRows = [...plain.container.querySelectorAll("li")].map((row) => row.outerHTML);
  const plainListClass = plain.container.querySelector("ul")?.className;
  await plain.unmount();

  const { List, received, rowRefs, handleRefs } = standInList();
  const onMove = (from: number, to: number) => void [from, to];
  const { container, unmount } = await renderList({ sortable: { List, onMove } });
  const last = received.at(-1);
  assert.deepEqual(last?.ids, entryListFixtures.fourRows.map((row) => row.id));
  assert.ok(last?.onMove === onMove, "the list didn't get the move handler");
  assert.equal(last?.listClassName, plainListClass, "the list doesn't draw its <ul> as the plain list does");
  assert.equal(container.querySelectorAll("ul").length, 1, "the entry list wraps the sortable list's <ul> in a list of its own");
  const rows = [...container.querySelectorAll("ul > li")];
  assert.equal(rows.length, 4);
  rows.forEach((row, index) => {
    const name = entryListFixtures.fourRows[index].name;
    assert.ok(rowRefs[index] === row, `${name}'s ref is not its row`);
    assert.equal(row.getAttribute("style"), `transform: translate3d(0px, ${index}px, 0);`);
    const handle = row.firstElementChild;
    assert.ok(handle instanceof window.HTMLButtonElement, `${name}'s grip is not a button`);
    assert.ok(handleRefs[index] === handle, `${name}'s handle ref is not its drag button`);
    assert.equal(handle.getAttribute("aria-label"), `Drag ${name}`);
    assert.equal(handle.getAttribute("aria-roledescription"), "sortable");
    assert.equal(unwrapped(row), plainRows[index], `${name}'s content changed`);
  });
  const moveButton = (label: string) => container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
  assert.ok(moveButton("Move Northwind Labs · Senior Frontend Engineer up")?.disabled, "the first row can move up");
  assert.ok(!moveButton("Move Northwind Labs · Senior Frontend Engineer down")?.disabled, "the first row can't move down");
  assert.ok(moveButton("Move Freelance · Web Developer down")?.disabled, "the last row can move down");
  assert.ok(!moveButton("Move Freelance · Web Developer up")?.disabled, "the last row can't move up");
  await unmount();
});

// An expanded entry's form as the cards draw it: its title row first, then a field.
const titledForm = (id: string) =>
  createElement(
    "div",
    null,
    createElement(EntryTitleRow, { heading: id, name: id, onMove: noop, onCollapse: noop, onRemove: noop }),
    createElement("input", { "aria-label": `${id} field` }),
  );

test("without a sortable list, the expanded row's title grip is not a button", async () => {
  const { container, unmount } = await renderList({ expandedId: "experience-kalye", expandedSlot: titledForm("experience-kalye") });
  const grip = container.querySelectorAll("li")[2].querySelector("svg.lucide-grip-vertical");
  assert.ok(grip, "the title row has no grip");
  assert.equal(grip.closest("button"), null, "the grip is a button, a keyboard stop that does nothing");
  await unmount();
});

test("in a sortable list the expanded row takes its binding, and its title row's grip is the drag button", async () => {
  const plain = await renderList({ expandedId: "experience-kalye", expandedSlot: titledForm("experience-kalye") });
  const plainRow = plain.container.querySelectorAll("li")[2].outerHTML;
  await plain.unmount();

  const { List, rowRefs, handleRefs } = standInList();
  const { container, unmount } = await renderList({
    expandedId: "experience-kalye",
    expandedSlot: titledForm("experience-kalye"),
    sortable: { List, onMove: noop },
  });
  const row = container.querySelectorAll("ul > li")[2];
  assert.ok(row, "the expanded row is missing");
  assert.ok(rowRefs[2] === row, "the expanded row's ref is not its row");
  assert.equal(row.getAttribute("style"), "transform: translate3d(0px, 2px, 0);");
  const handle = row.querySelector('button[aria-label="Drag experience-kalye"]');
  assert.ok(handle, "the title row's grip is not a drag button");
  assert.ok(handleRefs[2] === handle, "the handle ref is not the title row's drag button");
  assert.equal(handle.getAttribute("aria-roledescription"), "sortable");
  assert.ok(handle.classList.contains("touch-none"), `the drag button lets touch scroll: ${handle.className}`);
  assert.equal(unwrapped(row), plainRow, "the expanded row's content changed");
  await unmount();
});

test("in a sortable list, re-rendering the expanded row, as a keystroke in its form does, doesn't re-attach its node", async () => {
  // Each row's setNode is the same function on every render, as dnd-kit's is.
  const calls: (Element | null)[] = [];
  const setNodes = new Map<string, (node: HTMLLIElement | null) => void>();
  const List: FunctionComponent<SortableListProps> = ({ ids, renderItem }) =>
    createElement(
      "ul",
      null,
      ids.map((id, index) => {
        if (!setNodes.has(id)) setNodes.set(id, (node) => void (id === "experience-kalye" && calls.push(node)));
        return createElement(Fragment, { key: id }, renderItem(id, index, { setNode: setNodes.get(id) }));
      }),
    );
  let rerender: () => void = noop;
  const Wrapper = () => {
    const [count, setCount] = useState(0);
    rerender = () => setCount((previous) => previous + 1);
    return createElement(EntryList, {
      rows: entryListFixtures.fourRows,
      addLabel: "Add experience",
      expandedId: "experience-kalye",
      expandedSlot: createElement("input", { "aria-label": `typed ${count}` }),
      onExpand: noop,
      onMove: noop,
      onAdd: noop,
      sortable: { List, onMove: noop },
    });
  };
  const { container, unmount } = await render(createElement(Wrapper));
  await act(async () => rerender());
  await act(async () => rerender());
  assert.ok(container.querySelector('input[aria-label="typed 2"]'), "the list didn't re-render");
  assert.equal(calls.length, 1, `the expanded row's node was set ${calls.length} times`);
  assert.ok(calls[0] === container.querySelectorAll("ul > li")[2], "the expanded row's ref is not its row");
  await unmount();
});

test("in a sortable list, expanding a row still focuses its form's first text field", async () => {
  const { List } = standInList();
  const { container, unmount } = await renderStatefulList(formWithField, undefined, { List, onMove: noop });
  await act(async () => (chevron(container, "Brightline Studio · Software Engineer") as HTMLButtonElement).click());
  assert.ok(document.activeElement === field(container, "experience-brightline"), "focus isn't on the form's text field");
  await unmount();
});
