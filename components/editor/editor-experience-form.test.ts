import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement, type FunctionComponent } from "react";
import { experienceEntryFixtures, type ExperienceEntryProps } from "../../lib/editor-fixture.ts";
import { closeDom, loadComponents, render, textOf, typeInto } from "../test-dom.ts";

const modules = await loadComponents(
  readdirSync(import.meta.dirname)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(import.meta.dirname, file)),
);
const ExperienceEntryForm = modules["editor-experience-form"].ExperienceEntryForm as FunctionComponent<ExperienceEntryProps>;

after(closeDom);

const noop = () => {};

// Renders the form with the design's entry and the given props (no-op handlers by default).
const renderForm = (props: Partial<ExperienceEntryProps> = {}) =>
  render(
    createElement(ExperienceEntryForm, {
      item: experienceEntryFixtures.threeBullets,
      onFieldChange: noop,
      onBulletChange: noop,
      onAddBullet: noop,
      onRemoveBullet: noop,
      onMoveBullet: noop,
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

test("the title row shows the company in bold, in an accent-bordered card", async () => {
  const { container, unmount } = await renderForm();
  const card = container.firstElementChild;
  assert.ok(card, "the form rendered nothing");
  assert.ok(card.classList.contains("border-accent/60"), `the card has no accent border: ${card.className}`);
  const heading = card.querySelector("h3");
  assert.ok(heading, "the entry has no heading");
  assert.equal(textOf(heading), "Northwind Labs");
  assert.ok(heading.classList.contains("font-semibold"), "the company name isn't bold");
  const handle = heading.parentElement?.querySelector("svg.lucide-grip-vertical");
  assert.ok(handle, "the title row has no drag handle");
  assert.equal(handle.getAttribute("aria-hidden"), "true");
  await unmount();
});

test("the four fields show the design's labels and values, in order", async () => {
  const { container, unmount } = await renderForm();
  assert.deepEqual(
    [...container.querySelectorAll("label")].map((label) => textOf(label)),
    ["Company", "Job title", "Location", "Dates"],
  );
  assert.equal(fieldInput(container, "Company").value, "Northwind Labs");
  assert.equal(fieldInput(container, "Job title").value, "Senior Frontend Engineer");
  assert.equal(fieldInput(container, "Location").value, "Manila, Philippines");
  assert.equal(fieldInput(container, "Dates").value, "Mar 2022 – Present");
  await unmount();
});

test("typing in a field calls onFieldChange with its field and the typed value", async () => {
  const calls: unknown[][] = [];
  const { container, unmount } = await renderForm({ onFieldChange: (field, value) => calls.push([field, value]) });
  await typeInto(fieldInput(container, "Company"), "Acme");
  await typeInto(fieldInput(container, "Job title"), "Lead");
  await typeInto(fieldInput(container, "Location"), "Cebu");
  await typeInto(fieldInput(container, "Dates"), "2024");
  assert.deepEqual(calls, [
    ["company", "Acme"],
    ["title", "Lead"],
    ["location", "Cebu"],
    ["dates", "2024"],
  ]);
  await unmount();
});

test("a blank company names the entry by its job title, then as an untitled entry", async () => {
  const { threeBullets } = experienceEntryFixtures;
  const first = await renderForm({ item: { ...threeBullets, company: " " } });
  assert.equal(textOf(first.container.querySelector("h3")), "Senior Frontend Engineer");
  await first.unmount();
  const second = await renderForm({ item: { ...threeBullets, company: "", title: "" } });
  assert.equal(textOf(second.container.querySelector("h3")), "Untitled entry");
  await second.unmount();
});

test("the Dates hint reads \"e.g. Mon YYYY – Mon YYYY\" and describes the Dates input", async () => {
  const { container, unmount } = await renderForm();
  const dates = fieldInput(container, "Dates");
  const hintId = dates.getAttribute("aria-describedby");
  assert.ok(hintId, "the Dates input has no description");
  assert.equal(textOf(document.getElementById(hintId)), "e.g. Mon YYYY \u2013 Mon YYYY");
  for (const name of ["Company", "Job title", "Location"]) {
    assert.equal(fieldInput(container, name).getAttribute("aria-describedby"), null, `${name} has a hint`);
  }
  await unmount();
});
