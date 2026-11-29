import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import { experienceEditorFixture, type SortableListProps } from "../../lib/editor-fixture.ts";
import type { EntrySectionEditorProps } from "./editor-entry-list.tsx";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

const modules = await loadComponents(
  readdirSync(import.meta.dirname)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(import.meta.dirname, file)),
);
const ExperienceEditorCard = modules["editor-experience-card"].ExperienceEditorCard as FunctionComponent<EntrySectionEditorProps>;

after(closeDom);

const noop = () => {};

const renderCard = (props: Partial<EntrySectionEditorProps> = {}) =>
  render(
    createElement(ExperienceEditorCard, {
      ...experienceEditorFixture,
      onToggleVisible: noop,
      onMoveSection: noop,
      onExpand: noop,
      onMove: noop,
      onAdd: noop,
      ...props,
    }),
  );

test("the title row shows the briefcase icon, the Experience heading and \"4 entries\"", async () => {
  const { container, unmount } = await renderCard();
  const row = container.querySelector("h2")?.parentElement;
  assert.ok(row, "the card has no title row");
  assert.equal(textOf(row), "Experience4 entries");
  assert.ok(row.querySelector("svg.lucide-briefcase"), "the title row has no briefcase icon");
  assert.deepEqual(
    [...row.querySelectorAll("button")].map((button) => button.getAttribute("aria-label")),
    ["Move Experience up", "Move Experience down", "Show Experience"],
  );
  await unmount();
});

test("the card shows the design's four rows, all collapsed, then \"Add experience\"", async () => {
  const { container, unmount } = await renderCard();
  assert.deepEqual(
    [...container.querySelectorAll("li")].map((row) => [...row.querySelectorAll("span")].map((text) => textOf(text))),
    [
      ["Northwind Labs · Senior Frontend Engineer", "Mar 2022 – Present"],
      ["Brightline Studio · Software Engineer", "Jun 2019 – Feb 2022"],
      ["Kalye Digital · Junior Web Developer", "Jul 2018 – May 2019"],
      ["Freelance · Web Developer", "Jan 2017 – Jun 2018"],
    ],
  );
  assert.deepEqual(
    [...container.querySelectorAll('button[aria-label^="Expand "]')].map((button) => button.getAttribute("aria-label")),
    ["Expand Northwind Labs · Senior Frontend Engineer", "Expand Brightline Studio · Software Engineer", "Expand Kalye Digital · Junior Web Developer", "Expand Freelance · Web Developer"],
  );
  assert.equal(textOf([...container.querySelectorAll("button")].at(-1) ?? null), "Add experience");
  assert.equal(container.querySelector("input"), null, "the collapsed card has an input");
  await unmount();
});

test("a row's buttons and the add button call their handlers with the row's id", async () => {
  const calls: unknown[][] = [];
  const { container, unmount } = await renderCard({
    onExpand: (id) => calls.push(["expand", id]),
    onMove: (id, direction) => calls.push(["move", id, direction]),
    onAdd: () => calls.push(["add"]),
  });
  const click = async (label: string) => {
    const button = [...container.querySelectorAll("button")].find(
      (candidate) => (candidate.getAttribute("aria-label") ?? textOf(candidate)) === label,
    );
    assert.ok(button, `no "${label}" button`);
    await act(async () => button.click());
  };
  await click("Expand Brightline Studio · Software Engineer");
  await click("Move Kalye Digital · Junior Web Developer up");
  await click("Move Freelance · Web Developer down");
  await click("Add experience");
  assert.deepEqual(calls, [
    ["expand", "experience-brightline"],
    ["move", "experience-kalye", "up"],
    ["move", "experience-freelance", "down"],
    ["add"],
  ]);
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
  assert.deepEqual(received.at(-1)?.ids, experienceEditorFixture.rows.map((row) => row.id));
  assert.ok(received.at(-1)?.onMove === onMove, "the list didn't get the card's move handler");
  assert.equal(container.querySelectorAll("li").length, experienceEditorFixture.rows.length);
  await unmount();
});
