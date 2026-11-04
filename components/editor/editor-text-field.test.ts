import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

type TextFieldProps = {
  label: string;
  value: string;
  type?: "text" | "email" | "tel";
  hint?: string;
  onChange: (value: string) => void;
};

const modules = await loadComponents([join(import.meta.dirname, "editor-text-field.tsx")]);
const TextField = modules["editor-text-field"].TextField as FunctionComponent<TextFieldProps>;

after(closeDom);

const renderField = (props: Partial<TextFieldProps> = {}) =>
  render(createElement(TextField, { label: "Full name", value: "Alex Rivera", onChange: () => {}, ...props }));

test("the visible label is tied to the input, which shows the value", async () => {
  const { container, unmount } = await renderField();
  const label = container.querySelector("label");
  assert.ok(label, "the field has no label");
  assert.equal(textOf(label), "Full name");
  const input = label.control;
  assert.ok(input instanceof window.HTMLInputElement, "the label isn't tied to an input");
  assert.equal(input.value, "Alex Rivera");
  await unmount();
});

test("the input is a text input unless a type is given", async () => {
  const text = await renderField();
  assert.equal(text.container.querySelector("input")?.type, "text");
  await text.unmount();
  for (const type of ["email", "tel"] as const) {
    const field = await renderField({ type });
    assert.equal(field.container.querySelector("input")?.type, type);
    await field.unmount();
  }
});

test("a hint shows next to the label, outside it, and describes the input", async () => {
  const { container, unmount } = await renderField({ label: "Location", hint: "City-level" });
  const label = container.querySelector("label");
  assert.equal(textOf(label), "Location", "the hint is part of the label");
  const input = container.querySelector("input");
  assert.ok(input, "the field has no input");
  const hint = document.getElementById(input.getAttribute("aria-describedby") ?? "");
  assert.equal(textOf(hint), "City-level");
  await unmount();
});

test("with no hint, the input has no description", async () => {
  const { container, unmount } = await renderField();
  assert.equal(container.querySelector("input")?.getAttribute("aria-describedby"), null);
  await unmount();
});

test("typing calls onChange with the new value", async () => {
  const values: string[] = [];
  const { container, unmount } = await renderField({ onChange: (value) => values.push(value) });
  const input = container.querySelector("input");
  assert.ok(input, "the field has no input");
  // React only sees a value set past its own setter.
  const setValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  assert.ok(setValue, "jsdom inputs have no value setter");
  await act(async () => {
    setValue.call(input, "Ada");
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
  assert.deepEqual(values, ["Ada"]);
  await unmount();
});

test("two fields never share an input id", async () => {
  const first = await renderField();
  const second = await renderField();
  assert.notEqual(first.container.querySelector("input")?.id, second.container.querySelector("input")?.id);
  await first.unmount();
  await second.unmount();
});
