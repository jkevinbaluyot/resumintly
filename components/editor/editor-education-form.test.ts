import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import { educationEntryFixtures, type EducationEntryProps } from "../../lib/editor-fixture.ts";
import { closeDom, loadComponents, render, textOf, typeInto } from "../test-dom.ts";

const modules = await loadComponents(
  readdirSync(import.meta.dirname)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(import.meta.dirname, file)),
);
const EducationEntryForm = modules["editor-education-form"].EducationEntryForm as FunctionComponent<EducationEntryProps>;

after(closeDom);

const noop = () => {};

// Renders the form with the design's entry and the given props (no-op handlers by default).
const renderForm = (props: Partial<EducationEntryProps> = {}) =>
  render(
    createElement(EducationEntryForm, {
      item: educationEntryFixtures.design,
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

test("the title row shows the school in bold, in an accent-bordered card like the experience form", async () => {
  const { container, unmount } = await renderForm();
  const card = container.firstElementChild;
  assert.ok(card, "the form rendered nothing");
  for (const name of ["rounded-2xl", "border-accent/60", "bg-surface", "p-4"]) {
    assert.ok(card.classList.contains(name), `the card has no ${name}: ${card.className}`);
  }
  const heading = card.querySelector("h3");
  assert.ok(heading, "the entry has no heading");
  assert.equal(textOf(heading), "University of the Philippines Diliman");
  assert.ok(heading.classList.contains("font-semibold"), "the school name isn't bold");
  const handle = heading.parentElement?.querySelector("svg.lucide-grip-vertical");
  assert.ok(handle, "the title row has no drag handle");
  assert.equal(handle.getAttribute("aria-hidden"), "true");
  await unmount();
});

test("the four fields show the fixture's labels and values, in order", async () => {
  const { container, unmount } = await renderForm();
  assert.deepEqual(
    [...container.querySelectorAll("label")].map((label) => textOf(label)),
    ["School", "Degree", "Location", "Dates"],
  );
  assert.equal(fieldInput(container, "School").value, "University of the Philippines Diliman");
  assert.equal(fieldInput(container, "Degree").value, "B.S. Computer Science");
  assert.equal(fieldInput(container, "Location").value, "Quezon City, Philippines");
  assert.equal(fieldInput(container, "Dates").value, "Jun 2014 – Apr 2018");
  await unmount();
});

test("an empty new entry shows empty fields under an \"Untitled entry\" heading", async () => {
  const { container, unmount } = await renderForm({ item: educationEntryFixtures.empty });
  assert.equal(textOf(container.querySelector("h3")), "Untitled entry");
  for (const name of ["School", "Degree", "Location", "Dates"]) {
    assert.equal(fieldInput(container, name).value, "", `${name} isn't empty`);
  }
  await unmount();
});

test("the Dates hint reads \"e.g. Mon YYYY – Mon YYYY\" and describes the Dates input", async () => {
  const { container, unmount } = await renderForm();
  const dates = fieldInput(container, "Dates");
  const hintId = dates.getAttribute("aria-describedby");
  assert.ok(hintId, "the Dates input has no description");
  assert.equal(textOf(document.getElementById(hintId)), "e.g. Mon YYYY – Mon YYYY");
  for (const name of ["School", "Degree", "Location"]) {
    assert.equal(fieldInput(container, name).getAttribute("aria-describedby"), null, `${name} has a hint`);
  }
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

test("the title row's up, down, collapse and remove buttons are named after the school", async () => {
  const { container, unmount } = await renderForm();
  const row = container.querySelector("h3")?.parentElement;
  assert.ok(row, "the entry has no title row");
  const buttons = [...row.querySelectorAll("button")];
  const school = "University of the Philippines Diliman";
  assert.deepEqual(
    buttons.map((button) => button.getAttribute("aria-label")),
    [`Move ${school} up`, `Move ${school} down`, `Collapse ${school}`, `Remove ${school}`],
  );
  const [, , collapse, remove] = buttons;
  assert.equal(collapse.getAttribute("aria-expanded"), "true");
  assert.ok(collapse.querySelector("svg.lucide-chevron-up"), "Collapse has no up chevron");
  assert.ok(remove.querySelector("svg.lucide-x"), "Remove has no ×");
  for (const button of buttons) assert.equal(button.type, "button");
  assert.equal(container.querySelectorAll("button").length, 4, "the form has buttons outside its title row");
  await unmount();
});

test("an entry with no school is named \"untitled entry\" by its buttons", async () => {
  const { container, unmount } = await renderForm({ item: educationEntryFixtures.empty });
  await click(container, "Move untitled entry up");
  await click(container, "Collapse untitled entry");
  await click(container, "Remove untitled entry");
  await unmount();
});

test("typing in a field calls onFieldChange with its field and the typed value", async () => {
  const calls: unknown[][] = [];
  const { container, unmount } = await renderForm({ onFieldChange: (field, value) => calls.push([field, value]) });
  await typeInto(fieldInput(container, "School"), "Ateneo");
  await typeInto(fieldInput(container, "Degree"), "B.A.");
  await typeInto(fieldInput(container, "Location"), "Cebu");
  await typeInto(fieldInput(container, "Dates"), "2024");
  assert.deepEqual(calls, [
    ["school", "Ateneo"],
    ["degree", "B.A."],
    ["location", "Cebu"],
    ["dates", "2024"],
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
  const school = "University of the Philippines Diliman";
  await click(container, `Move ${school} up`);
  await click(container, `Move ${school} down`);
  await click(container, `Collapse ${school}`);
  await click(container, `Remove ${school}`);
  assert.deepEqual(calls, [["move", "up"], ["move", "down"], ["collapse"], ["remove"]]);
  await unmount();
});

test("the form imports no store or storage, only React, the icons, editor components and their types", () => {
  const source = readFileSync(join(import.meta.dirname, "editor-education-form.tsx"), "utf8");
  const specifiers = [...source.matchAll(/from "([^"]+)"/g)].map(([, specifier]) => specifier);
  assert.ok(specifiers.length > 0, "the form imports nothing");
  for (const specifier of specifiers) {
    assert.match(specifier, /^(react|lucide-react|@\/components\/editor\/editor-[\w-]+|@\/lib\/editor-fixture)$/);
  }
});
