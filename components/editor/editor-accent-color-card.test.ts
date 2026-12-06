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

test("leaving the hex field calls onHexBlur", async () => {
  let blurs = 0;
  const { container, unmount } = await renderCard(accentColorEditorFixtures.navy, { onHexBlur: () => blurs++ });
  const field = hexField(container);
  await act(async () => field.focus());
  await act(async () => field.blur());
  assert.equal(blurs, 1);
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

// Each swatch button's name (its label text, the dot holds none) and aria-pressed, in order.
const pressedStates = (container: HTMLElement) =>
  [...container.querySelectorAll("button")].map((button) => [textOf(button), button.getAttribute("aria-pressed")]);

// The names of the pressed swatches.
const pressedNames = (container: HTMLElement) =>
  pressedStates(container).filter(([, pressed]) => pressed === "true").map(([name]) => name);

test("each swatch is a button named by its label, with only Navy pressed", async () => {
  const { container, unmount } = await renderCard();
  assert.deepEqual(pressedStates(container), [
    ["Black", "false"],
    ["Navy", "true"],
    ["Burgundy", "false"],
    ["Forest", "false"],
    ["Slate", "false"],
    ["Custom", "false"],
  ]);
  for (const button of container.querySelectorAll("button")) assert.equal(button.type, "button");
  await unmount();
});

test("with a colour no preset has, only Custom is pressed", async () => {
  const { container, unmount } = await renderCard(accentColorEditorFixtures.custom);
  assert.deepEqual(pressedNames(container), ["Custom"]);
  await unmount();
});

test("a preset is pressed whatever the case of the selected hex", async () => {
  const { container, unmount } = await renderCard({ ...accentColorEditorFixtures.navy, selected: "#1f3a5f" });
  assert.deepEqual(pressedNames(container), ["Navy"]);
  await unmount();
});

// jsdom draws nothing, so the dot's classes are the only check of the ring.
test("the pressed swatch's dot is ringed in the foreground colour", async () => {
  const { container, unmount } = await renderCard();
  for (const button of container.querySelectorAll("button")) {
    assert.ok(button.classList.contains("group"), `the ${textOf(button)} swatch is not a group`);
    const dot = button.querySelector("span");
    assert.ok(dot, `the ${textOf(button)} swatch has no dot`);
    for (const name of ["group-aria-pressed:ring-2", "group-aria-pressed:ring-foreground"]) {
      assert.ok(dot.classList.contains(name), `the ${textOf(button)} dot has no ${name}`);
    }
  }
  await unmount();
});

test("a half-typed hex shows in the field while the selected colour's swatch stays pressed", async () => {
  const { container, unmount } = await renderCard({ ...accentColorEditorFixtures.navy, hexText: "#1F" });
  assert.equal(hexField(container).value, "#1F");
  assert.deepEqual(pressedNames(container), ["Navy"]);
  await unmount();
});

test("a hex error shows under the field row, which it describes, and marks the field invalid", async () => {
  const { container, unmount } = await renderCard({ ...accentColorEditorFixtures.navy, hexText: "#12ab", hexError: "Enter a hex colour like #1A2B3C." });
  const field = hexField(container);
  const error = document.getElementById(field.getAttribute("aria-describedby") ?? "");
  assert.ok(error instanceof window.HTMLParagraphElement, "the hex field isn't described by an error");
  assert.equal(textOf(error), "Enter a hex colour like #1A2B3C.");
  assert.equal(error.getAttribute("role"), "alert", "the error isn't announced");
  assert.ok(error.classList.contains("text-danger"), "the error isn't in the danger colour");
  assert.equal(field.getAttribute("aria-invalid"), "true");
  assert.ok(error.parentElement === field.parentElement?.parentElement, "the error isn't in the card's row under the field");
  await unmount();
});

test("with no hex error, the field is not invalid, not described and has no error text", async () => {
  const { container, unmount } = await renderCard();
  const field = hexField(container);
  assert.equal(field.getAttribute("aria-invalid"), null);
  assert.equal(field.getAttribute("aria-describedby"), null);
  assert.equal(container.querySelector(".text-danger"), null);
  await unmount();
});

test("a hex warning shows under the field row, which it describes, without marking the field invalid", async () => {
  const { container, unmount } = await renderCard({ ...accentColorEditorFixtures.navy, hexText: "#FFFF00", selected: "#FFFF00", hexWarning: "Hard to read on white." });
  const field = hexField(container);
  const warning = document.getElementById(field.getAttribute("aria-describedby") ?? "");
  assert.ok(warning instanceof window.HTMLParagraphElement, "the hex field isn't described by a warning");
  assert.equal(textOf(warning), "Hard to read on white.");
  assert.equal(warning.getAttribute("role"), "status", "the warning isn't announced politely");
  assert.ok(warning.classList.contains("text-danger"), "the warning isn't in the danger colour");
  assert.equal(field.getAttribute("aria-invalid"), null, "a warning marked the field invalid");
  assert.ok(warning.parentElement === field.parentElement?.parentElement, "the warning isn't in the card's row under the field");
  await unmount();
});

test("with both a hex error and a warning, only the error shows", async () => {
  const { container, unmount } = await renderCard({ ...accentColorEditorFixtures.navy, hexText: "#12ab", hexError: "Bad hex.", hexWarning: "Hard to read on white." });
  const field = hexField(container);
  const message = document.getElementById(field.getAttribute("aria-describedby") ?? "");
  assert.ok(message, "the hex field isn't described by a message");
  assert.equal(textOf(message), "Bad hex.");
  assert.equal(container.querySelectorAll(".text-danger").length, 1);
  await unmount();
});

test("the hex field takes at most 7 characters, with no spellcheck or autocomplete", async () => {
  const { container, unmount } = await renderCard();
  const field = hexField(container);
  assert.equal(field.maxLength, 7);
  assert.equal(field.getAttribute("spellcheck"), "false");
  assert.equal(field.getAttribute("autocomplete"), "off");
  await unmount();
});

// jsdom has no layout, so the classes are the only check that a narrow pane wraps the swatches instead of overflowing.
test("the swatches and the hex field wrap in a narrow pane", async () => {
  const { container, unmount } = await renderCard();
  const row = swatch(container, "Black").parentElement;
  assert.ok(row, "the swatch has no row");
  assert.ok(row.classList.contains("flex-wrap"), "the swatch row does not wrap");
  assert.ok(row.parentElement?.classList.contains("flex-wrap"), "the card does not wrap the hex field under the swatches");
  await unmount();
});

// The card's outerHTML without its hex message and the attributes pointing to it, with the useId id (new on each render) blanked.
const markupWithoutMessage = (container: HTMLElement) => {
  const section = container.querySelector("section");
  assert.ok(section, "the card is not a section");
  const field = hexField(container);
  document.getElementById(field.getAttribute("aria-describedby") ?? "")?.remove();
  field.removeAttribute("aria-describedby");
  field.removeAttribute("aria-invalid");
  return section.outerHTML.replaceAll(section.getAttribute("aria-labelledby") ?? "", "ID");
};

test("a hex error or warning adds only its text: the swatches and hex field keep their markup", async () => {
  const plain = await renderCard();
  const expected = markupWithoutMessage(plain.container);
  await plain.unmount();
  for (const message of [{ hexError: "Bad hex." }, { hexWarning: "Hard to read on white." }]) {
    const { container, unmount } = await renderCard({ ...accentColorEditorFixtures.navy, ...message });
    assert.equal(container.querySelectorAll("p").length, 2, `${Object.keys(message)[0]} adds no message`);
    assert.equal(markupWithoutMessage(container), expected, `${Object.keys(message)[0]} changed more than its message`);
    await unmount();
  }
});
