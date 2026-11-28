import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { act, createElement, Fragment, type FunctionComponent } from "react";
import {
  referenceRows,
  referencesEditorFixture,
  referencesEditorOnRequestFixture,
  type SortableListProps,
} from "../../lib/editor-fixture.ts";
import { exampleResume } from "../../lib/example-resume.ts";
import type { ReferencesEditorProps } from "./editor-references-card.tsx";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

const modules = await loadComponents(
  readdirSync(import.meta.dirname)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(import.meta.dirname, file)),
);
const ReferencesEditorCard = modules["editor-references-card"].ReferencesEditorCard as FunctionComponent<ReferencesEditorProps>;

after(closeDom);

const noop = () => {};

const renderCard = (props: Partial<ReferencesEditorProps> = {}) =>
  render(
    createElement(ReferencesEditorCard, {
      ...referencesEditorFixture,
      onToggleVisible: noop,
      onModeChange: noop,
      onExpand: noop,
      onMove: noop,
      onAdd: noop,
      ...props,
    }),
  );

const titleRow = (container: HTMLElement) => {
  const row = container.querySelector("h2")?.parentElement;
  assert.ok(row, "the card has no title row");
  return row;
};

test("the card is a section named by its References heading, fixed at the bottom, with the people icon and \"2 entries\"", async () => {
  const { container, unmount } = await renderCard();
  const section = container.querySelector("section");
  assert.ok(section, "the card is not a section");
  assert.equal(textOf(document.getElementById(section.getAttribute("aria-labelledby") ?? "")), "References");
  const row = titleRow(container);
  assert.equal(textOf(row), "ReferencesFixed at bottom2 entries");
  assert.ok(row.querySelector("svg.lucide-lock"), "the title row has no lock icon");
  assert.ok(row.querySelector("svg.lucide-users"), "the title row has no people icon");
  assert.ok(row.querySelector("svg.lucide-eye"), "the title row has no eye icon");
  assert.deepEqual(
    [...row.querySelectorAll("button")].map((button) => [button.getAttribute("aria-label"), button.getAttribute("aria-checked")]),
    [["Show References", "true"]],
  );
  await unmount();
});

test("the card shows the mode control with \"Show entries\" picked, the design's two rows, then \"Add reference\"", async () => {
  const { container, unmount } = await renderCard();
  const radios = [...container.querySelectorAll('[role="radiogroup"] [role="radio"]')];
  assert.deepEqual(
    radios.map((radio) => [textOf(radio), radio.getAttribute("aria-checked")]),
    [
      ["Show entries", "true"],
      ['"Available upon request"', "false"],
    ],
  );
  const rows = [...container.querySelectorAll("li")];
  assert.deepEqual(
    rows.map((row) => [...row.querySelectorAll("span")].map((text) => textOf(text))),
    [
      ["Maria Santos · Northwind Labs", "Engineering Manager"],
      ["David Chen · Brightline Studio", "CTO"],
    ],
  );
  assert.deepEqual(
    [...rows[0].querySelectorAll("button")].map((button) => button.getAttribute("aria-label")),
    [
      "Move Maria Santos · Northwind Labs up",
      "Move Maria Santos · Northwind Labs down",
      "Expand Maria Santos · Northwind Labs",
    ],
  );
  const group = container.querySelector('[role="radiogroup"]');
  assert.ok(group && rows[0] && group.compareDocumentPosition(rows[0]) & window.Node.DOCUMENT_POSITION_FOLLOWING, "the rows come before the mode control");
  assert.equal(textOf([...container.querySelectorAll("button")].at(-1) ?? null), "Add reference");
  assert.equal(container.querySelector("input"), null, "the collapsed card has an input");
  await unmount();
});

test("on request, \"Available upon request\" is picked and the rows and add button are hidden", async () => {
  const { container, unmount } = await renderCard(referencesEditorOnRequestFixture);
  assert.deepEqual(
    [...container.querySelectorAll('[role="radio"]')].map((radio) => radio.getAttribute("aria-checked")),
    ["false", "true"],
  );
  assert.equal(container.querySelector("li"), null, "the rows still show");
  assert.ok(
    ![...container.querySelectorAll("button")].some((button) => textOf(button) === "Add reference"),
    "the add button still shows",
  );
  assert.match(textOf(titleRow(container)), /2 entries$/);
  await unmount();
});

test("the mode control, the rows, the add button and the switch call their handlers", async () => {
  const calls: unknown[][] = [];
  const { container, unmount } = await renderCard({
    onToggleVisible: (next) => calls.push(["visible", next]),
    onModeChange: (mode) => calls.push(["mode", mode]),
    onExpand: (id) => calls.push(["expand", id]),
    onMove: (id, direction) => calls.push(["move", id, direction]),
    onAdd: () => calls.push(["add"]),
  });
  for (const button of container.querySelectorAll("button")) await act(async () => button.click());
  assert.deepEqual(calls, [
    ["visible", false],
    ["mode", "full"],
    ["mode", "onRequest"],
    ["move", "reference-maria", "up"],
    ["move", "reference-maria", "down"],
    ["expand", "reference-maria"],
    ["move", "reference-david", "up"],
    ["move", "reference-david", "down"],
    ["expand", "reference-david"],
    ["add"],
  ]);
  await unmount();
});

test("a reference with a blank name and company shows \"Untitled entry\" and is named \"untitled entry\"", async () => {
  const [item] = exampleResume.references.items;
  const { container, unmount } = await renderCard({ rows: referenceRows([{ ...item, name: " ", company: "" }]) });
  const row = container.querySelector("li");
  assert.ok(row, "the card has no row");
  assert.deepEqual(
    [...row.querySelectorAll("span")].map((text) => textOf(text)),
    ["Untitled entry", "Engineering Manager"],
  );
  assert.equal(row.querySelector('button[aria-label="Expand untitled entry"]')?.tagName, "BUTTON");
  await unmount();
});

test("a sortable list gets the reference ids and the card's move handler, and turns each grip into a drag button", async () => {
  const received: { ids: readonly string[]; onMove: unknown }[] = [];
  // Stands in for the dnd-kit list: it draws its own <ul> and renders every row in it with a binding of its own.
  const List: FunctionComponent<SortableListProps> = ({ ids, onMove, renderItem, listClassName }) => {
    received.push({ ids, onMove });
    return createElement(
      "ul",
      { className: listClassName },
      ids.map((id, index) => createElement(Fragment, { key: id }, renderItem(id, index, { handleProps: {} }))),
    );
  };
  const onMove = (from: number, to: number) => void [from, to];
  const { container, unmount } = await renderCard({ sortableEntries: { List, onMove } });
  const last = received.at(-1);
  assert.deepEqual(last?.ids, ["reference-maria", "reference-david"]);
  assert.ok(last?.onMove === onMove, "the list didn't get the card's move handler");
  assert.deepEqual(
    [...container.querySelectorAll("li > button:first-child")].map((button) => button.getAttribute("aria-label")),
    ["Drag Maria Santos · Northwind Labs", "Drag David Chen · Brightline Studio"],
  );
  await unmount();
});
