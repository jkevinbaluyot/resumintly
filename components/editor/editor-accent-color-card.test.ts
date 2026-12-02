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
