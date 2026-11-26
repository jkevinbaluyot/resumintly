import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import { referenceEntryFixtures, type ReferenceEntryProps } from "../../lib/editor-fixture.ts";
import { closeDom, loadComponents, render, textOf, typeInto } from "../test-dom.ts";

const modules = await loadComponents(
  readdirSync(import.meta.dirname)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(import.meta.dirname, file)),
);
const ReferenceEntryForm = modules["editor-reference-form"].ReferenceEntryForm as FunctionComponent<ReferenceEntryProps>;

after(closeDom);

const noop = () => {};

// Renders the form with the design's reference and the given props (no-op handlers by default).
const renderForm = (props: Partial<ReferenceEntryProps> = {}) =>
  render(
    createElement(ReferenceEntryForm, {
      item: referenceEntryFixtures.design,
      onFieldChange: noop,
      onCollapse: noop,
      onRemove: noop,
      onMove: noop,
      ...props,
    }),
  );

// The input the label with this exact text is tied to.
const fieldInput = (container: HTMLElement, name: string) => {
  const label = [...container.querySelectorAll("label")].find((candidate) => textOf(candidate) === name);
  assert.ok(label, `no "${name}" label`);
  const input = label.control;
  assert.ok(input instanceof window.HTMLInputElement, `the "${name}" label isn't tied to an input`);
  return input;
};

// What the buttons call the design's reference: name · company, as its collapsed row does.
const name = "Maria Santos · Northwind Labs";

// Clicks the button whose accessible name (or text) is `label`.
const click = async (container: HTMLElement, label: string) => {
  const button = [...container.querySelectorAll("button")].find(
    (candidate) => (candidate.getAttribute("aria-label") ?? textOf(candidate)) === label,
  );
  assert.ok(button, `no "${label}" button`);
  await act(async () => button.click());
};

test("typing in a field calls onFieldChange with its field and the typed value", async () => {
  const calls: unknown[][] = [];
  const { container, unmount } = await renderForm({ onFieldChange: (field, value) => calls.push([field, value]) });
  await typeInto(fieldInput(container, "Name"), "Ana Cruz");
  await typeInto(fieldInput(container, "Title"), "CTO");
  await typeInto(fieldInput(container, "Company"), "Acme");
  await typeInto(fieldInput(container, "Email"), "ana@acme.io");
  await typeInto(fieldInput(container, "Phone"), "+1 415 555 0100");
  assert.deepEqual(calls, [
    ["name", "Ana Cruz"],
    ["title", "CTO"],
    ["company", "Acme"],
    ["email", "ana@acme.io"],
    ["phone", "+1 415 555 0100"],
  ]);
  await unmount();
});

test("the title row's buttons call onMove, onCollapse and onRemove", async () => {
  const calls: unknown[][] = [];
  const { container, unmount } = await renderForm({
    onMove: (direction) => calls.push(["move", direction]),
    onCollapse: () => calls.push(["collapse"]),
    onRemove: () => calls.push(["remove"]),
  });
  await click(container, `Move ${name} up`);
  await click(container, `Move ${name} down`);
  await click(container, `Collapse ${name}`);
  await click(container, `Remove ${name}`);
  assert.deepEqual(calls, [["move", "up"], ["move", "down"], ["collapse"], ["remove"]]);
  await unmount();
});

test("the form imports no store or storage, only React, the icons, editor components and their types", () => {
  const source = readFileSync(join(import.meta.dirname, "editor-reference-form.tsx"), "utf8");
  // Static (`from "x"`), side-effect (`import "x"`) and dynamic (`import("x")`) imports, in either quote.
  const specifiers = [...source.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*(["'])([^"']+)\1/g)].map(
    ([, , specifier]) => specifier,
  );
  assert.ok(specifiers.length > 0, "the form imports nothing");
  assert.doesNotMatch(source, /\brequire\s*\(/, "the form uses require()");
  for (const specifier of specifiers) {
    assert.match(specifier, /^(react|lucide-react|@\/components\/editor\/editor-[\w-]+|@\/lib\/editor-fixture)$/);
  }
});
