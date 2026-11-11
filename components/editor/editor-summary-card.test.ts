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
import { closeDom, loadComponents, render, textOf, typeIntoTextArea } from "../test-dom.ts";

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

// The textarea the visible "Summary" label is tied to.
const summaryField = (container: HTMLElement) => {
  const label = [...container.querySelectorAll("label")].find((candidate) => textOf(candidate) === "Summary");
  assert.ok(label, 'no "Summary" label');
  const field = label.control;
  assert.ok(field instanceof window.HTMLTextAreaElement, 'the "Summary" label isn\'t tied to a textarea');
  return field;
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

test("the Summary field is a one-row textarea under its visible label, showing the summary", async () => {
  const { container, unmount } = await renderCard();
  const field = summaryField(container);
  assert.equal(field.value, summaryEditorFixture.text);
  assert.equal(field.rows, 1);
  assert.equal(container.querySelectorAll("textarea").length, 1);
  assert.equal(container.querySelector("input"), null, "the card has an input");
  await unmount();
});

test("the field's hint reads as in the design, and describes the field", async () => {
  const { container, unmount } = await renderCard();
  const field = summaryField(container);
  const hint = document.getElementById(field.getAttribute("aria-describedby") ?? "");
  assert.ok(hint, "the field has no aria-describedby hint");
  assert.equal(textOf(hint), "Supports **bold**, *italic*, [link](url)");
  await unmount();
});

test("a long summary keeps its whole text in the field", async () => {
  const { container, unmount } = await renderCard(summaryEditorLongFixture);
  assert.equal(summaryField(container).value, summaryEditorLongFixture.text);
  await unmount();
});

test("typing in the field calls onSummaryChange with the new text", async () => {
  const calls: string[] = [];
  const { container, unmount } = await renderCard(summaryEditorFixture, { onSummaryChange: (text) => calls.push(text) });
  await typeIntoTextArea(summaryField(container), "Designer turned engineer.");
  assert.deepEqual(calls, ["Designer turned engineer."]);
  await unmount();
});

// jsdom lays nothing out, so the field's classes are the only check of how it is sized.
test("the field keeps the design's single row, and grows to show several wrapped lines only while it has focus", async () => {
  const { container, unmount } = await renderCard(summaryEditorLongFixture);
  const classes = [...summaryField(container).classList];
  for (const name of ["h-9", "overflow-hidden", "whitespace-nowrap"]) assert.ok(classes.includes(name), `the field at rest has no ${name}`);
  for (const name of ["focus:h-auto", "focus:min-h-9", "focus:field-sizing-content", "focus:whitespace-pre-wrap", "focus:overflow-y-auto"]) {
    assert.ok(classes.includes(name), `the focused field has no ${name}`);
  }
  assert.ok(classes.some((name) => name.startsWith("focus:max-h-")), "the focused field's height isn't capped");
  assert.ok(classes.every((name) => !/^(field-sizing|max-h-|min-h-|h-auto)/.test(name)), "the field grows without focus");
  await unmount();
});
