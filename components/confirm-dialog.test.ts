import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import type { ConfirmDialogProps } from "./confirm-dialog.tsx";
import { closeDom, loadComponents, render, textOf } from "./test-dom.ts";

// After test-dom: React DOM needs a document before it loads.
const { createRoot } = await import("react-dom/client");

// The body goes in as createElement's child argument, so not among the props.
type DialogProps = Omit<ConfirmDialogProps, "children">;

const modules = await loadComponents([join(import.meta.dirname, "confirm-dialog.tsx")]);
const ConfirmDialog = modules["confirm-dialog"].ConfirmDialog as FunctionComponent<DialogProps>;

after(closeDom);

// jsdom has no showModal() or close(), so these stand in for the browser's.
const dialogCalls: string[] = [];
window.HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
  dialogCalls.push("showModal");
  this.setAttribute("open", "");
};
window.HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
  dialogCalls.push("close");
  this.removeAttribute("open");
};

const noop = () => {};

const dialogElement = (props: Partial<DialogProps> = {}) =>
  createElement(
    ConfirmDialog,
    {
      icon: createElement("svg", { className: "test-icon" }),
      title: "Start over?",
      cancelLabel: "Keep it",
      onCancel: noop,
      actions: createElement("button", { type: "button" }, "Go on"),
      ...props,
    },
    "The body.",
  );

test("the dialog shows the icon in its tile, then the title as a heading, then the body", async () => {
  const { container, unmount } = await render(dialogElement());
  const icon = container.querySelector("svg.test-icon");
  const heading = container.querySelector("h2");
  const body = [...container.querySelectorAll("p")].find((p) => textOf(p) === "The body.");
  assert.ok(icon, "no icon");
  assert.ok(heading, "no heading");
  assert.ok(body, "no body");
  assert.equal(textOf(heading), "Start over?");
  assert.ok(icon.compareDocumentPosition(heading) & window.Node.DOCUMENT_POSITION_FOLLOWING, "the icon is not first");
  assert.ok(heading.compareDocumentPosition(body) & window.Node.DOCUMENT_POSITION_FOLLOWING, "the body is above the title");
  await unmount();
});

test("the dialog stays closed by default", async () => {
  dialogCalls.length = 0;
  const { container, unmount } = await render(dialogElement());
  const dialog = container.querySelector("dialog");
  assert.ok(dialog, "not a native dialog");
  assert.equal(dialog.hasAttribute("open"), false);
  assert.deepEqual(dialogCalls, []);
  await unmount();
});

test("the open prop opens the dialog as a modal and closes it again", async () => {
  dialogCalls.length = 0;
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(dialogElement({ open: true })));
  assert.deepEqual(dialogCalls, ["showModal"]);
  // A second render must not open it again: showModal() throws on an open dialog.
  await act(async () => root.render(dialogElement({ open: true, title: "Changed" })));
  assert.deepEqual(dialogCalls, ["showModal"]);
  await act(async () => root.render(dialogElement({ open: false })));
  assert.deepEqual(dialogCalls, ["showModal", "close"]);
  assert.equal(container.querySelector("dialog")?.hasAttribute("open"), false);
  await act(async () => root.unmount());
  container.remove();
});

test("the cancel button is on the left, the actions together on the right, and cancel calls onCancel", async () => {
  let cancels = 0;
  const { container, unmount } = await render(dialogElement({ onCancel: () => (cancels += 1) }));
  const [cancel, action, ...others] = [...container.querySelectorAll("button")];
  assert.deepEqual(others, []);
  assert.equal(textOf(cancel), "Keep it");
  assert.equal(cancel.type, "button");
  assert.equal(textOf(action), "Go on");
  const row = cancel.parentElement;
  assert.ok(row?.classList.contains("justify-between"), "the buttons aren't pushed to the two sides");
  assert.equal(action.parentElement?.parentElement, row, "the actions aren't grouped in the row");
  await act(async () => cancel.click());
  assert.equal(cancels, 1);
  await unmount();
});

test("Escape calls onCancel and leaves closing to the open prop", async () => {
  let cancels = 0;
  const { container, unmount } = await render(dialogElement({ onCancel: () => (cancels += 1) }));
  const dialog = container.querySelector("dialog");
  assert.ok(dialog, "no dialog");
  // The browser fires cancel on Escape, then closes the dialog unless the event is prevented.
  const escape = new window.Event("cancel", { cancelable: true });
  await act(async () => dialog.dispatchEvent(escape));
  assert.equal(cancels, 1);
  assert.equal(escape.defaultPrevented, true, "the browser would close the dialog behind the open prop's back");
  await unmount();
});

test("the heading is the dialog's accessible name", async () => {
  const { container, unmount } = await render(dialogElement());
  const dialog = container.querySelector("dialog");
  const heading = container.querySelector("h2");
  assert.ok(dialog && heading, "no dialog or heading");
  assert.ok(heading.id, "the heading has no id");
  assert.equal(dialog.getAttribute("aria-labelledby"), heading.id);
  await unmount();
});

test("the body is the dialog's accessible description", async () => {
  const { container, unmount } = await render(dialogElement());
  const dialog = container.querySelector("dialog");
  assert.ok(dialog, "no dialog");
  const describedBy = dialog.getAttribute("aria-describedby");
  assert.ok(describedBy, "the dialog has no description");
  assert.equal(textOf(document.getElementById(describedBy)), "The body.");
  await unmount();
});

test("the actions stay on the right when the row wraps", async () => {
  const { container, unmount } = await render(dialogElement());
  const action = [...container.querySelectorAll("button")].find((button) => textOf(button) === "Go on");
  // justify-between leaves a lone item on a wrapped line at the left.
  assert.ok(action?.parentElement?.classList.contains("ml-auto"), "wrapped actions would sit on the left");
  await unmount();
});

test("with no error, the dialog shows no alert", async () => {
  const { container, unmount } = await render(dialogElement());
  assert.equal(container.querySelector('[role="alert"]'), null);
  await unmount();
});

test("an error shows as an alert below the body and above the buttons, leaving the body the description", async () => {
  const { container, unmount } = await render(dialogElement({ error: "It went wrong." }));
  const dialog = container.querySelector("dialog");
  const alert = container.querySelector('[role="alert"]');
  const body = [...container.querySelectorAll("p")].find((p) => textOf(p) === "The body.");
  const cancel = container.querySelector("button");
  assert.ok(dialog && alert && body && cancel, "no dialog, alert, body or button");
  assert.ok(dialog.contains(alert), "the alert isn't in the dialog");
  assert.equal(textOf(alert), "It went wrong.");
  assert.equal(body.contains(alert), false, "the alert is part of the body");
  assert.ok(body.compareDocumentPosition(alert) & window.Node.DOCUMENT_POSITION_FOLLOWING, "the alert is above the body");
  assert.ok(alert.compareDocumentPosition(cancel) & window.Node.DOCUMENT_POSITION_FOLLOWING, "the alert is below the buttons");
  assert.ok(alert.classList.contains("text-danger"), "the alert isn't in the error colour");
  assert.equal(dialog.getAttribute("aria-describedby"), body.id, "the description is no longer the body");
  await unmount();
});

test("the dialog is hidden in print", async () => {
  const { container, unmount } = await render(dialogElement());
  assert.ok(container.querySelector("dialog")?.classList.contains("print:hidden"), "the dialog would print");
  await unmount();
});
