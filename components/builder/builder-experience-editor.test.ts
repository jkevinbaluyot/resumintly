import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

const editorDir = join(import.meta.dirname, "..", "editor");

// The container and the editor cards and forms it renders.
const modules = await loadComponents([
  join(import.meta.dirname, "builder-experience-editor.tsx"),
  ...readdirSync(editorDir)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(editorDir, file)),
]);
const BuilderExperienceEditor = modules["builder-experience-editor"].BuilderExperienceEditor as FunctionComponent;

after(closeDom);

// The button with this exact accessible name.
const buttonNamed = (container: HTMLElement, name: string) => {
  const button = container.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`);
  assert.ok(button, `there is no "${name}" button`);
  return button;
};

// The input tied to the label with this exact text.
const inputLabelled = (container: HTMLElement, name: string) => {
  const label = [...container.querySelectorAll("label")].find((candidate) => textOf(candidate) === name);
  assert.ok(label, `there is no "${name}" label`);
  const input = label.htmlFor ? document.getElementById(label.htmlFor) : label.querySelector("input");
  assert.ok(input, `the "${name}" label has no input`);
  return input;
};

test("every experience entry starts collapsed", async () => {
  const { container, unmount } = await render(createElement(BuilderExperienceEditor));
  assert.equal(container.querySelectorAll("input").length, 0, "an entry's form is open");
  assert.equal(container.querySelectorAll('button[aria-label^="Expand "]').length, 4);
  await unmount();
});

test("clicking a collapsed row's chevron opens its form and focuses its Company field", async () => {
  const { container, unmount } = await render(createElement(BuilderExperienceEditor));
  const chevron = buttonNamed(container, "Expand Brightline Studio · Software Engineer");
  await act(async () => chevron.click());

  assert.deepEqual(
    [...container.querySelectorAll("h3")].map((heading) => textOf(heading)),
    ["Brightline Studio"],
    "the Brightline Studio form didn't open",
  );
  const company = inputLabelled(container, "Company");
  assert.equal((company as HTMLInputElement).value, "Brightline Studio");
  assert.equal(document.activeElement, company, "focus isn't on the Company field");
  await unmount();
});

test("opening another entry collapses the open one and focuses the new form's Company field", async () => {
  const { container, unmount } = await render(createElement(BuilderExperienceEditor));
  const first = buttonNamed(container, "Expand Brightline Studio · Software Engineer");
  await act(async () => first.click());
  const second = buttonNamed(container, "Expand Kalye Digital · Junior Web Developer");
  await act(async () => second.click());

  assert.deepEqual(
    [...container.querySelectorAll("h3")].map((heading) => textOf(heading)),
    ["Kalye Digital"],
    "Kalye Digital's form isn't the only one open",
  );
  buttonNamed(container, "Expand Brightline Studio · Software Engineer");
  const company = inputLabelled(container, "Company");
  assert.equal((company as HTMLInputElement).value, "Kalye Digital");
  assert.equal(document.activeElement, company, "focus isn't on the Company field");
  await unmount();
});

test("clicking an open entry's collapse chevron closes its form and focuses its row's chevron", async () => {
  const { container, unmount } = await render(createElement(BuilderExperienceEditor));
  await act(async () => buttonNamed(container, "Expand Brightline Studio · Software Engineer").click());
  await act(async () => buttonNamed(container, "Collapse Brightline Studio").click());

  assert.equal(container.querySelectorAll("input").length, 0, "an entry's form is still open");
  const chevron = buttonNamed(container, "Expand Brightline Studio · Software Engineer");
  // `ok` rather than `equal`: a failed `equal` prints a diff of both DOM nodes, which can blow the memory cap.
  assert.ok(document.activeElement === chevron, "focus isn't on the row's chevron");
  await unmount();
});

test("collapsing an entry opened from another one focuses its own row's chevron", async () => {
  const { container, unmount } = await render(createElement(BuilderExperienceEditor));
  await act(async () => buttonNamed(container, "Expand Brightline Studio · Software Engineer").click());
  await act(async () => buttonNamed(container, "Expand Kalye Digital · Junior Web Developer").click());
  await act(async () => buttonNamed(container, "Collapse Kalye Digital").click());

  assert.equal(container.querySelectorAll("input").length, 0, "an entry's form is still open");
  const chevron = buttonNamed(container, "Expand Kalye Digital · Junior Web Developer");
  assert.ok(document.activeElement === chevron, "focus isn't on Kalye Digital's chevron");
  await unmount();
});
