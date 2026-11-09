import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import {
  summaryEditorFixture,
  summaryEditorLongFixture,
  type SummaryEditorEvents,
  type SummaryEditorProps,
} from "../../lib/editor-fixture.ts";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

const modules = await loadComponents(
  readdirSync(import.meta.dirname)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(import.meta.dirname, file)),
);
const SummaryEditorCard = modules["editor-summary-card"].SummaryEditorCard as FunctionComponent<SummaryEditorProps>;

after(closeDom);

const noop = () => {};

// Renders the card with `summary` and the given handlers (no-ops by default).
const renderCard = (summary = summaryEditorFixture, events: Partial<SummaryEditorEvents> = {}) =>
  render(
    createElement(SummaryEditorCard, {
      summary,
      onToggleVisible: noop,
      onMoveSection: noop,
      onSummaryChange: noop,
      ...events,
    }),
  );

// The row holding the card's heading.
const titleRow = (container: HTMLElement) => {
  const row = container.querySelector("h2")?.parentElement;
  assert.ok(row, "the card has no title row");
  return row;
};

test("the card is a section named by its Summary heading", async () => {
  const { container, unmount } = await renderCard();
  const section = container.querySelector("section");
  assert.ok(section, "the card is not a section");
  const heading = document.getElementById(section.getAttribute("aria-labelledby") ?? "");
  assert.equal(heading?.tagName, "H2");
  assert.equal(textOf(heading), "Summary");
  await unmount();
});

test("the title row shows the drag handle, the lines icon and the Summary heading, in order, with no count", async () => {
  const { container, unmount } = await renderCard();
  const row = titleRow(container);
  assert.equal(textOf(row), "Summary");
  const [grip, lines] = [...row.querySelectorAll("svg")];
  assert.ok(grip.classList.contains("lucide-grip-vertical"), "the first icon is not the drag handle");
  assert.match(lines.getAttribute("class") ?? "", /lucide-(align-left|text-align-start)/, "the second icon is not the lines icon");
  assert.ok(lines.compareDocumentPosition(row.querySelector("h2") as Node) & window.Node.DOCUMENT_POSITION_FOLLOWING, "the icons are not before the heading");
  await unmount();
});

test("the title row ends with up, down, the eye and the switch, on", async () => {
  const { container, unmount } = await renderCard();
  const row = titleRow(container);
  const buttons = [...row.querySelectorAll("button")];
  assert.deepEqual(
    buttons.map((button) => button.getAttribute("aria-label")),
    ["Move Summary up", "Move Summary down", "Show Summary"],
  );
  assert.equal(buttons[2].getAttribute("role"), "switch");
  assert.equal(buttons[2].getAttribute("aria-checked"), "true");
  assert.ok(row.querySelector("svg.lucide-eye"), "the title row has no eye icon");
  await unmount();
});

test("the switch and the move buttons call their handlers", async () => {
  const calls: unknown[][] = [];
  const { container, unmount } = await renderCard(summaryEditorFixture, {
    onToggleVisible: (next) => calls.push(["visible", next]),
    onMoveSection: (direction) => calls.push(["move", direction]),
  });
  for (const button of titleRow(container).querySelectorAll("button")) await act(async () => button.click());
  assert.deepEqual(calls, [["move", "up"], ["move", "down"], ["visible", false]]);
  await unmount();
});

test("the fixtures cover the design's summary and a long one", () => {
  assert.equal(summaryEditorFixture.visible, true);
  assert.match(summaryEditorFixture.text, /^Frontend engineer with six years of experience building fast, accessible/);
  assert.ok(summaryEditorLongFixture.text.length > 300, "the long summary fixture isn't long");
});
