import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import {
  accentColorEditorFixtures,
  type AccentColorEditorData,
  type AccentColorEditorEvents,
  type AccentColorEditorProps,
} from "../../lib/editor-fixture.ts";
import { closeDom, loadComponents, render, textOf, typeInto } from "../test-dom.ts";

const modules = await loadComponents(
  readdirSync(import.meta.dirname)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(import.meta.dirname, file)),
);
const AccentColorEditorCard = modules["editor-accent-color-card"].AccentColorEditorCard as FunctionComponent<AccentColorEditorProps>;

after(closeDom);

const noop = () => {};

// Renders the card with `data` and the given handlers (no-ops by default).
const renderCard = (data: AccentColorEditorData = accentColorEditorFixtures.navy, events: Partial<AccentColorEditorEvents> = {}) =>
  render(createElement(AccentColorEditorCard, { ...data, onSelectPreset: noop, onCustom: noop, onHexChange: noop, ...events }));

// The swatch button whose text is `name`.
const swatch = (container: HTMLElement, name: string) => {
  const button = [...container.querySelectorAll("button")].find((candidate) => textOf(candidate) === name);
  assert.ok(button, `no "${name}" swatch`);
  return button;
};

// The hex text field.
const hexField = (container: HTMLElement) => {
  const field = container.querySelector('input[aria-label="Accent colour hex"]');
  assert.ok(field instanceof window.HTMLInputElement, "no hex field");
  return field;
};

test("clicking a preset swatch calls onSelectPreset with its hex, and Custom calls onCustom", async () => {
  const calls: unknown[][] = [];
  const { container, unmount } = await renderCard(accentColorEditorFixtures.navy, {
    onSelectPreset: (hex) => calls.push(["preset", hex]),
    onCustom: () => calls.push(["custom"]),
    onHexChange: (text) => calls.push(["hex", text]),
  });
  for (const name of ["Black", "Burgundy", "Slate", "Custom"]) await act(async () => swatch(container, name).click());
  assert.deepEqual(calls, [["preset", "#000000"], ["preset", "#800020"], ["preset", "#475569"], ["custom"]]);
  await unmount();
});

test("typing in the hex field calls onHexChange with the text", async () => {
  const calls: string[] = [];
  const { container, unmount } = await renderCard(accentColorEditorFixtures.navy, { onHexChange: (text) => calls.push(text) });
  await typeInto(hexField(container), "#12ab");
  assert.deepEqual(calls, ["#12ab"]);
  await unmount();
});

test("the card is a section named by its Style · Accent colour heading", async () => {
  const { container, unmount } = await renderCard();
  const section = container.querySelector("section");
  assert.ok(section, "the card is not a section");
  const heading = document.getElementById(section.getAttribute("aria-labelledby") ?? "");
  assert.equal(heading?.tagName, "H2");
  assert.equal(textOf(heading), "Style · Accent colour");
  await unmount();
});

test("the title row shows the palette icon, the heading and the caption, in order", async () => {
  const { container, unmount } = await renderCard();
  const row = container.querySelector("h2")?.parentElement;
  assert.ok(row, "the card has no title row");
  assert.equal(textOf(row.querySelector("h2")), "Style · Accent colour");
  assert.equal(textOf(row.querySelector("p")), "Name, headings and rules");
  assert.equal(row.children.length, 3, "the title row holds more than the icon, the heading and the caption");
  const icons = [...row.querySelectorAll("svg")];
  assert.equal(icons.length, 1);
  assert.ok(icons[0].classList.contains("lucide-palette"), "the icon is not the palette");
  assert.equal(icons[0].getAttribute("aria-hidden"), "true");
  assert.ok(icons[0].compareDocumentPosition(row.querySelector("h2") as Node) & window.Node.DOCUMENT_POSITION_FOLLOWING, "the icon is not before the heading");
  await unmount();
});

test("the card shows the six swatches with their labels in the design's order, then the hex field showing the selected colour", async () => {
  const { container, unmount } = await renderCard();
  const buttons = [...container.querySelectorAll("button")];
  assert.deepEqual(buttons.map((button) => textOf(button)), ["Black", "Navy", "Burgundy", "Forest", "Slate", "Custom"]);
  const field = hexField(container);
  assert.equal(field.value, "#1F3A5F");
  assert.ok(buttons[5].compareDocumentPosition(field) & window.Node.DOCUMENT_POSITION_FOLLOWING, "the hex field is not after the swatches");
  assert.equal(container.querySelectorAll("input").length, 1);
  await unmount();
});

// "#1F3A5F" → "rgb(31, 58, 95)", as jsdom reports an inline colour.
const rgb = (hex: string) => `rgb(${[1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)).join(", ")})`;

test("each preset swatch is filled with its colour from props, and Custom with the rainbow", async () => {
  const { container, unmount } = await renderCard();
  for (const preset of accentColorEditorFixtures.navy.presets) {
    const dot = swatch(container, preset.name).querySelector("span");
    assert.ok(dot, `the ${preset.name} swatch has no dot`);
    assert.equal(dot.style.backgroundColor, rgb(preset.hex), `the ${preset.name} swatch's fill`);
  }
  const custom = swatch(container, "Custom").querySelector("span");
  assert.ok(custom?.classList.contains("bg-rainbow"), "the Custom swatch is not the rainbow");
  await unmount();
});

test("with a custom colour selected, the hex field shows it", async () => {
  const { container, unmount } = await renderCard(accentColorEditorFixtures.custom);
  assert.equal(hexField(container).value, accentColorEditorFixtures.custom.selected);
  await unmount();
});
