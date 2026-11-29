import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import { educationEditorFixture, entryListFixtures, type SortableListProps } from "../../lib/editor-fixture.ts";
import type { EntrySectionEditorProps } from "./editor-entry-list.tsx";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

const modules = await loadComponents(
  readdirSync(import.meta.dirname)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(import.meta.dirname, file)),
);
const EducationEditorCard = modules["editor-education-card"].EducationEditorCard as FunctionComponent<EntrySectionEditorProps>;

after(closeDom);

const noop = () => {};

const renderCard = (props: Partial<EntrySectionEditorProps> = {}) =>
  render(
    createElement(EducationEditorCard, {
      ...educationEditorFixture,
      onToggleVisible: noop,
      onMoveSection: noop,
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

test("the card is a section named by its Education heading, with the cap icon and \"1 entry\"", async () => {
  const { container, unmount } = await renderCard();
  const section = container.querySelector("section");
  assert.ok(section, "the card is not a section");
  assert.equal(textOf(document.getElementById(section.getAttribute("aria-labelledby") ?? "")), "Education");
  const row = titleRow(container);
  assert.equal(textOf(row), "Education1 entry");
  assert.ok(row.querySelector("svg.lucide-graduation-cap"), "the title row has no graduation cap icon");
  assert.deepEqual(
    [...row.querySelectorAll("button")].map((button) => button.getAttribute("aria-label")),
    ["Move Education up", "Move Education down", "Show Education"],
  );
  await unmount();
});

test("the card shows the design's row, then \"Add education\"", async () => {
  const { container, unmount } = await renderCard();
  const rows = [...container.querySelectorAll("li")];
  assert.equal(rows.length, 1);
  assert.deepEqual(
    [...rows[0].querySelectorAll("span")].map((text) => textOf(text)),
    ["University of the Philippines Diliman", "Jun 2014 – Apr 2018"],
  );
  assert.deepEqual(
    [...rows[0].querySelectorAll("button")].map((button) => button.getAttribute("aria-label")),
    [
      "Move University of the Philippines Diliman · B.S. Computer Science up",
      "Move University of the Philippines Diliman · B.S. Computer Science down",
      "Expand University of the Philippines Diliman · B.S. Computer Science",
    ],
  );
  assert.equal(textOf([...container.querySelectorAll("button")].at(-1) ?? null), "Add education");
  assert.equal(container.querySelector("input"), null, "the collapsed card has an input");
  await unmount();
});

test("the row, the add button and the title row call their handlers", async () => {
  const calls: unknown[][] = [];
  const { container, unmount } = await renderCard({
    onToggleVisible: (next) => calls.push(["visible", next]),
    onMoveSection: (direction) => calls.push(["section", direction]),
    onExpand: (id) => calls.push(["expand", id]),
    onMove: (id, direction) => calls.push(["move", id, direction]),
    onAdd: () => calls.push(["add"]),
  });
  for (const button of container.querySelectorAll("button")) await act(async () => button.click());
  assert.deepEqual(calls, [
    ["section", "up"],
    ["section", "down"],
    ["visible", false],
    ["move", "education-up-diliman", "up"],
    ["move", "education-up-diliman", "down"],
    ["expand", "education-up-diliman"],
    ["add"],
  ]);
  await unmount();
});

test("with no rows, the card says \"0 entries\" and shows only the add button", async () => {
  const { container, unmount } = await renderCard({ rows: entryListFixtures.empty });
  assert.match(textOf(titleRow(container)), /0 entries$/);
  assert.equal(container.querySelector("li"), null);
  await unmount();
});

test("the expanded row shows the slot in its place", async () => {
  const { container, unmount } = await renderCard({
    expandedId: "education-up-diliman",
    expandedSlot: createElement("p", null, "Education form"),
  });
  assert.equal(textOf(container.querySelector("li")), "Education form");
  await unmount();
});

test("a sortable list draws the rows, with the card's ids and move handler", async () => {
  const received: Pick<SortableListProps, "ids" | "onMove">[] = [];
  const onMove = (from: number, to: number) => void [from, to];
  const List: FunctionComponent<SortableListProps> = ({ ids, onMove: move, listClassName, renderItem }) => {
    received.push({ ids, onMove: move });
    return createElement("ul", { className: listClassName }, ids.map((id, index) => renderItem(id, index, {})));
  };
  const { container, unmount } = await renderCard({ sortable: { List, onMove } });
  assert.deepEqual(received.at(-1)?.ids, ["education-up-diliman"]);
  assert.ok(received.at(-1)?.onMove === onMove, "the list didn't get the card's move handler");
  assert.equal(container.querySelectorAll("li").length, 1);
  await unmount();
});
