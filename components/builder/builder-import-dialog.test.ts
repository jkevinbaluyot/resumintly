import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

type Props = { open?: boolean; onCancel: () => void; onExportAndImport: () => void; onReplace: () => void };

const modules = await loadComponents([
  join(import.meta.dirname, "..", "confirm-dialog.tsx"),
  join(import.meta.dirname, "builder-import-dialog.tsx"),
]);
const BuilderImportDialog = modules["builder-import-dialog"].BuilderImportDialog as FunctionComponent<Props>;

after(closeDom);

const noop = () => {};

const renderDialog = (events: Partial<Props> = {}) =>
  render(createElement(BuilderImportDialog, { onCancel: noop, onExportAndImport: noop, onReplace: noop, ...events }));

test("the dialog shows the upload icon and its title", async () => {
  const { container, unmount } = await renderDialog();
  assert.ok(container.querySelector("svg.lucide-arrow-up-to-line"), "no upload icon");
  assert.equal(textOf(container.querySelector("h2")), "Replace your resume with this file?");
  await unmount();
});

test("the buttons read Cancel, Export & import and Replace, in that order", async () => {
  const { container, unmount } = await renderDialog();
  const buttons = [...container.querySelectorAll("button")];
  assert.deepEqual(buttons.map(textOf), ["Cancel", "Export & import", "Replace"]);
  for (const button of buttons) {
    assert.equal(button.type, "button", `${textOf(button)} is not type="button"`);
  }
  const [cancel, exportAndImport, replace] = buttons;
  assert.ok(exportAndImport.querySelector("svg.lucide-arrow-down-to-line"), "Export & import has no download icon");
  assert.equal(exportAndImport.parentElement, replace.parentElement);
  assert.notEqual(cancel.parentElement, replace.parentElement);
  assert.equal(exportAndImport.className, cancel.className, "Export & import isn't styled like Cancel");
  await unmount();
});

test("each button calls its own handler prop", async () => {
  const calls: string[] = [];
  const { container, unmount } = await renderDialog({
    onCancel: () => calls.push("cancel"),
    onExportAndImport: () => calls.push("export"),
    onReplace: () => calls.push("replace"),
  });
  const [cancel, exportAndImport, replace] = container.querySelectorAll("button");
  await act(async () => cancel.click());
  await act(async () => exportAndImport.click());
  await act(async () => replace.click());
  assert.deepEqual(calls, ["cancel", "export", "replace"]);
  await unmount();
});

test("Escape on the dialog calls onCancel and is not left to close it", async () => {
  const calls: string[] = [];
  const { container, unmount } = await renderDialog({ onCancel: () => calls.push("cancel") });
  const dialog = container.querySelector("dialog");
  assert.ok(dialog, "no dialog");
  const event = new window.Event("cancel", { cancelable: true });
  await act(async () => void dialog.dispatchEvent(event));
  assert.equal(event.defaultPrevented, true);
  assert.deepEqual(calls, ["cancel"]);
  await unmount();
});

test("all the controls are inside the dialog, which is opened modal", async () => {
  const showModal = window.HTMLDialogElement.prototype.showModal;
  let modalCalls = 0;
  window.HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    modalCalls += 1;
    this.setAttribute("open", "");
  };
  try {
    const { container, unmount } = await renderDialog({ open: true });
    assert.equal(modalCalls, 1, "the dialog wasn't opened with showModal()");
    const dialog = container.querySelector("dialog");
    assert.equal(container.querySelectorAll("button").length, dialog?.querySelectorAll("button").length);
    await unmount();
  } finally {
    window.HTMLDialogElement.prototype.showModal = showModal;
  }
});

for (const file of ["builder-import-dialog.tsx"]) {
  test(`${file} imports no store or navigation and touches no storage`, () => {
    const source = readFileSync(join(import.meta.dirname, file), "utf8");
    const imports = [...source.matchAll(/from "([^"]+)"/g)].map((match) => match[1]);
    const allowed = ["lucide-react", "@/components/confirm-dialog"];
    assert.deepEqual(imports.filter((name) => !allowed.includes(name)), []);
    assert.doesNotMatch(source, /localStorage|sessionStorage|indexedDB|document\.cookie|window\.location|history\.|fetch\(/);
  });
}
