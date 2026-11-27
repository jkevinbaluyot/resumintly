import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import { referenceEntryFixtures, referenceRows, type ReferenceEntryProps } from "../../lib/editor-fixture.ts";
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

test("the title row shows the name in bold, in an accent-bordered card like the experience form", async () => {
  const { container, unmount } = await renderForm();
  const card = container.firstElementChild;
  assert.ok(card, "the form rendered nothing");
  for (const token of ["flex", "flex-col", "gap-3", "rounded-2xl", "border-accent/60", "bg-surface", "p-4"]) {
    assert.ok(card.classList.contains(token), `the card isn't styled like the experience form (${token}): ${card.className}`);
  }
  const heading = card.querySelector("h3");
  assert.ok(heading, "the entry has no heading");
  assert.equal(textOf(heading), "Maria Santos");
  assert.ok(heading.classList.contains("font-semibold"), "the name isn't bold");
  const handle = heading.parentElement?.querySelector("svg.lucide-grip-vertical");
  assert.ok(handle, "the title row has no drag handle");
  assert.equal(handle.getAttribute("aria-hidden"), "true");
  await unmount();
});

test("the five fields show the fixture's labels and values, in order", async () => {
  const { container, unmount } = await renderForm();
  assert.deepEqual(
    [...container.querySelectorAll("label")].map((label) => textOf(label)),
    ["Name", "Title", "Company", "Email", "Phone"],
  );
  assert.equal(fieldInput(container, "Name").value, "Maria Santos");
  assert.equal(fieldInput(container, "Title").value, "Engineering Manager");
  assert.equal(fieldInput(container, "Company").value, "Northwind Labs");
  assert.equal(fieldInput(container, "Email").value, "maria.santos@northwind.io");
  assert.equal(fieldInput(container, "Phone").value, "+63 917 555 0142");
  await unmount();
});

test("Email and Phone use type email and tel; the other fields are plain text", async () => {
  const { container, unmount } = await renderForm();
  assert.equal(fieldInput(container, "Email").type, "email");
  assert.equal(fieldInput(container, "Phone").type, "tel");
  for (const label of ["Name", "Title", "Company"]) {
    assert.equal(fieldInput(container, label).type, "text", `${label} isn't a text input`);
  }
  await unmount();
});

test("every field turns off autofill, as it holds someone else's details, not the user's", async () => {
  const { container, unmount } = await renderForm();
  for (const label of ["Name", "Title", "Company", "Email", "Phone"]) {
    assert.equal(fieldInput(container, label).getAttribute("autocomplete"), "off", `${label} allows autofill`);
  }
  await unmount();
});

test("every input has a visible label tied to it", async () => {
  const { container, unmount } = await renderForm();
  const inputs = [...container.querySelectorAll("input")];
  assert.equal(inputs.length, 5, "the form doesn't have exactly five inputs");
  for (const input of inputs) {
    const [label] = input.labels ?? [];
    assert.ok(label, `an input (${input.value}) has no label`);
    assert.ok(textOf(label).trim(), "a label has no visible text");
    assert.ok(!label.classList.contains("sr-only") && !label.hidden, `the "${textOf(label)}" label is hidden`);
  }
  await unmount();
});

test("an empty new reference shows empty fields under an \"Untitled entry\" heading", async () => {
  const { container, unmount } = await renderForm({ item: referenceEntryFixtures.empty });
  const heading = container.querySelector("h3");
  assert.equal(textOf(heading), "Untitled entry");
  assert.ok(heading?.classList.contains("italic"), "the placeholder heading looks like a typed name");
  for (const label of ["Name", "Title", "Company", "Email", "Phone"]) {
    assert.equal(fieldInput(container, label).value, "", `${label} isn't empty`);
  }
  await unmount();
});

test("a reference with only a company has an \"Untitled entry\" heading, but its buttons name the company", async () => {
  const item = { ...referenceEntryFixtures.empty, company: "Acme" };
  const { container, unmount } = await renderForm({ item });
  const heading = container.querySelector("h3");
  assert.equal(textOf(heading), "Untitled entry", "the heading isn't the name alone, as in Education");
  assert.ok(heading?.classList.contains("italic"), "the placeholder heading looks like a typed name");
  const labels = [...container.querySelectorAll("button")].map((button) => button.getAttribute("aria-label"));
  assert.ok(labels.includes("Collapse Acme"), `the buttons don't name the company: ${labels.join(", ")}`);
  await unmount();
});

// Clicks the button whose accessible name (or text) is `label`.
const click = async (container: HTMLElement, label: string) => {
  const button = [...container.querySelectorAll("button")].find(
    (candidate) => (candidate.getAttribute("aria-label") ?? textOf(candidate)) === label,
  );
  assert.ok(button, `no "${label}" button`);
  await act(async () => button.click());
};

test("the title row's up, down, collapse and remove buttons are named after the reference's name and company", async () => {
  const { container, unmount } = await renderForm();
  const row = container.querySelector("h3")?.parentElement;
  assert.ok(row, "the entry has no title row");
  const buttons = [...row.querySelectorAll("button")];
  assert.deepEqual(
    buttons.map((button) => button.getAttribute("aria-label")),
    [`Move ${name} up`, `Move ${name} down`, `Collapse ${name}`, `Remove ${name}`],
  );
  const [, , collapse, remove] = buttons;
  assert.equal(collapse.getAttribute("aria-expanded"), "true");
  assert.ok(collapse.querySelector("svg.lucide-chevron-up"), "Collapse has no up chevron");
  assert.ok(remove.querySelector("svg.lucide-x"), "Remove has no ×");
  for (const button of buttons) assert.equal(button.type, "button");
  assert.equal(container.querySelectorAll("button").length, 4, "the form has buttons outside its title row");
  await unmount();
});

test("the form names its reference as the collapsed row does, so Expand and Collapse name the same entry", async () => {
  const { design } = referenceEntryFixtures;
  const [row] = referenceRows([design]);
  const { container, unmount } = await renderForm();
  const labels = [...container.querySelectorAll("button")].map((button) => button.getAttribute("aria-label"));
  assert.ok(labels.includes(`Collapse ${row.name}`), `no "Collapse ${row.name}" button: ${labels.join(", ")}`);
  await unmount();
});

test("a reference with no name or company is named \"untitled entry\" by its buttons", async () => {
  const calls: unknown[][] = [];
  const { container, unmount } = await renderForm({
    item: referenceEntryFixtures.empty,
    onMove: (direction) => calls.push(["move", direction]),
    onCollapse: () => calls.push(["collapse"]),
    onRemove: () => calls.push(["remove"]),
  });
  await click(container, "Move untitled entry up");
  await click(container, "Move untitled entry down");
  await click(container, "Collapse untitled entry");
  await click(container, "Remove untitled entry");
  assert.deepEqual(calls, [["move", "up"], ["move", "down"], ["collapse"], ["remove"]]);
  await unmount();
});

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
