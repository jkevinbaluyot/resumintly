import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import {
  educationEntryFixtures,
  educationRows,
  entryListFixtures,
  type EducationEntryProps,
} from "../../lib/editor-fixture.ts";
import type { EducationItem } from "../../lib/resume-schema.ts";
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

const school = "University of the Philippines Diliman";
// What the buttons call the design's entry: school · degree, as its collapsed row does.
const name = `${school} · B.S. Computer Science`;

test("the title row shows the school in bold, in an accent-bordered card like the experience form", async () => {
  const { container, unmount } = await renderForm();
  const card = container.firstElementChild;
  assert.ok(card, "the form rendered nothing");
  assert.ok(card.classList.contains("border-accent/60"), `the card has no accent border: ${card.className}`);
  const heading = card.querySelector("h3");
  assert.ok(heading, "the entry has no heading");
  assert.equal(textOf(heading), school);
  assert.ok(heading.classList.contains("font-semibold"), "the school name isn't bold");
  assert.ok(!heading.classList.contains("italic"), "the school name is styled as a placeholder");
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
  const heading = container.querySelector("h3");
  assert.equal(textOf(heading), "Untitled entry");
  assert.ok(heading?.classList.contains("italic"), "the placeholder heading looks like a typed school");
  assert.equal(heading?.getAttribute("title"), null, "the placeholder heading has a hover title");
  for (const label of ["School", "Degree", "Location", "Dates"]) {
    assert.equal(fieldInput(container, label).value, "", `${label} isn't empty`);
  }
  await unmount();
});

test("a long school name truncates in the heading and shows in full on hover", async () => {
  const longSchool = entryListFixtures.longName[0].primary;
  const { container, unmount } = await renderForm({ item: { ...educationEntryFixtures.design, school: longSchool } });
  const heading = container.querySelector("h3");
  assert.ok(heading, "the entry has no heading");
  assert.ok(heading.classList.contains("truncate"), "the heading doesn't truncate");
  assert.equal(heading.getAttribute("title"), longSchool);
  await unmount();
});

test("the Dates hint reads \"e.g. Mon YYYY – Mon YYYY\" and describes the Dates input", async () => {
  const { container, unmount } = await renderForm();
  const dates = fieldInput(container, "Dates");
  const hintId = dates.getAttribute("aria-describedby");
  assert.ok(hintId, "the Dates input has no description");
  assert.equal(textOf(document.getElementById(hintId)), "e.g. Mon YYYY – Mon YYYY");
  for (const label of ["School", "Degree", "Location"]) {
    assert.equal(fieldInput(container, label).getAttribute("aria-describedby"), null, `${label} has a hint`);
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

test("the title row's up, down and collapse buttons and the bottom Remove button are named after the school and degree", async () => {
  const { container, unmount } = await renderForm();
  const row = container.querySelector("h3")?.parentElement;
  assert.ok(row, "the entry has no title row");
  const buttons = [...row.querySelectorAll("button")];
  assert.deepEqual(
    buttons.map((button) => button.getAttribute("aria-label")),
    [`Move ${name} up`, `Move ${name} down`, `Collapse ${name}`],
  );
  const [, , collapse] = buttons;
  assert.equal(collapse.getAttribute("aria-expanded"), "true");
  assert.ok(collapse.querySelector("svg.lucide-chevron-up"), "Collapse has no up chevron");
  for (const button of buttons) assert.equal(button.type, "button");
  const all = [...container.querySelectorAll("button")];
  assert.equal(all.length, 4, "the form has buttons besides its title row and Remove");
  const remove = all[3];
  assert.equal(remove.getAttribute("aria-label"), `Remove ${name}`);
  assert.equal(textOf(remove), "Remove");
  assert.equal(remove.type, "button");
  assert.ok(remove.querySelector("svg.lucide-trash-2"), "Remove has no trash icon");
  const lastField = fieldInput(container, "Dates");
  assert.ok(lastField.compareDocumentPosition(remove) & window.Node.DOCUMENT_POSITION_FOLLOWING, "Remove isn't after the fields");
  await unmount();
});

test("an entry with no school or degree is named \"untitled entry\" by its buttons", async () => {
  const calls: unknown[][] = [];
  const { container, unmount } = await renderForm({
    item: educationEntryFixtures.empty,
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

// The Remove button's accessible name, for this entry.
const removeName = async (item: EducationItem) => {
  const { container, unmount } = await renderForm({ item });
  const label = [...container.querySelectorAll("button")].at(-1)?.getAttribute("aria-label");
  await unmount();
  return label;
};

test("two degrees at the same school get different button names", async () => {
  const { design } = educationEntryFixtures;
  const bachelor = await removeName(design);
  const master = await removeName({ ...design, id: "education-ms", degree: "M.S. Computer Science" });
  assert.notEqual(bachelor, master);
});

test("an entry with a degree and no school is named by its degree", async () => {
  assert.equal(await removeName({ ...educationEntryFixtures.empty, degree: "B.A. History" }), "Remove B.A. History");
});

test("the form names its entry as the collapsed row does, so Expand and Collapse name the same entry", async () => {
  const { design } = educationEntryFixtures;
  const [row] = educationRows([design]);
  assert.equal(await removeName(design), `Remove ${row.name}`);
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
  await click(container, `Move ${name} up`);
  await click(container, `Move ${name} down`);
  await click(container, `Collapse ${name}`);
  await click(container, `Remove ${name}`);
  assert.deepEqual(calls, [["move", "up"], ["move", "down"], ["collapse"], ["remove"]]);
  await unmount();
});

test("the form imports no store or storage, only React, the icons, editor components and their types", () => {
  const source = readFileSync(join(import.meta.dirname, "editor-education-form.tsx"), "utf8");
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
