import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement, type FunctionComponent } from "react";
import { headerEditorFixture, type HeaderEditorProps } from "../../lib/editor-fixture.ts";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

const modules = await loadComponents(
  readdirSync(import.meta.dirname)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(import.meta.dirname, file)),
);
const HeaderEditorCard = modules["editor-header-card"].HeaderEditorCard as FunctionComponent<HeaderEditorProps>;

after(closeDom);

const renderCard = (header = headerEditorFixture) => render(createElement(HeaderEditorCard, { header }));

// The input the label with this exact text is tied to.
const fieldInput = (container: HTMLElement, name: string) => {
  const label = [...container.querySelectorAll("label")].find((candidate) => textOf(candidate) === name);
  assert.ok(label, `no "${name}" label`);
  const input = label.control;
  assert.ok(input instanceof window.HTMLInputElement, `the "${name}" label isn't tied to an input`);
  return input;
};

test("the card's four fields have visible labels tied to their inputs, with email and tel types", async () => {
  const { container, unmount } = await renderCard();
  assert.equal(fieldInput(container, "Full name").type, "text");
  assert.equal(fieldInput(container, "Email").type, "email");
  assert.equal(fieldInput(container, "Contact number").type, "tel");
  assert.equal(fieldInput(container, "Location").type, "text");
  await unmount();
});

test("every input in the card has a name", async () => {
  const { container, unmount } = await renderCard();
  const inputs = [...container.querySelectorAll("input")];
  assert.ok(inputs.length > 0, "the card has no inputs");
  for (const input of inputs) {
    const named = (input.labels?.length ?? 0) > 0 || input.getAttribute("aria-label");
    assert.ok(named, `the input showing "${input.value}" has no label`);
  }
  await unmount();
});
