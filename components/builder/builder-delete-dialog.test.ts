import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import {
  deleteDialogEmptyNameFixture,
  deleteDialogFixture,
  deleteDialogLongNameFixture,
  deleteDialogWhitespaceNameFixture,
  type DeleteDialogData,
  type DeleteDialogEvents,
} from "../../lib/builder-fixture.ts";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

const modules = await loadComponents([
  join(import.meta.dirname, "..", "confirm-dialog.tsx"),
  join(import.meta.dirname, "builder-delete-dialog.tsx"),
]);
const BuilderDeleteDialog = modules["builder-delete-dialog"].BuilderDeleteDialog as FunctionComponent<
  DeleteDialogData & DeleteDialogEvents & { exportAndDeleteDisabled?: boolean; error?: string }
>;

after(closeDom);

const noop = () => {};

// Renders the dialog with `data` and the given handlers (no-ops by default).
const renderDialog = (
  data: DeleteDialogData,
  events: Partial<DeleteDialogEvents> = {},
  exportAndDeleteDisabled?: boolean,
) =>
  render(
    createElement(BuilderDeleteDialog, {
      ...data,
      onCancel: noop,
      onExportAndDelete: noop,
      onDelete: noop,
      ...events,
      exportAndDeleteDisabled,
    }),
  );

// The paragraph under the heading.
const bodyOf = (container: Element) => {
  const body = container.querySelector("h2 + p");
  assert.ok(body, "no body under the heading");
  return body;
};

test("the dialog shows the trash icon and the title, as in the design", async () => {
  const { container, unmount } = await renderDialog(deleteDialogFixture);
  assert.ok(container.querySelector("svg.lucide-trash"), "no trash icon");
  assert.equal(textOf(container.querySelector("h2")), "Delete this resume?");
  await unmount();
});

test("the body names the resume's owner in bold, word for word", async () => {
  const { container, unmount } = await renderDialog(deleteDialogFixture);
  const body = bodyOf(container);
  assert.equal(
    textOf(body),
    "This permanently removes Alex Rivera's resume from this browser. It can't be undone. Export it as JSON first if you want to keep a copy.",
  );
  assert.equal(textOf(body.querySelector("strong")), "Alex Rivera");
  await unmount();
});

for (const [label, fixture] of [
  ["an empty", deleteDialogEmptyNameFixture],
  ["a whitespace-only", deleteDialogWhitespaceNameFixture],
] as const) {
  test(`with ${label} name, the body reads "your resume" and has nothing in bold`, async () => {
    const { container, unmount } = await renderDialog(fixture);
    const body = bodyOf(container);
    assert.equal(
      textOf(body),
      "This permanently removes your resume from this browser. It can't be undone. Export it as JSON first if you want to keep a copy.",
    );
    assert.equal(body.querySelector("strong"), null);
    await unmount();
  });
}

test("the buttons read Cancel, Export & delete and Delete, in that order", async () => {
  const { container, unmount } = await renderDialog(deleteDialogFixture);
  const buttons = [...container.querySelectorAll("button")];
  assert.deepEqual(buttons.map(textOf), ["Cancel", "Export & delete", "Delete"]);
  for (const button of buttons) {
    assert.equal(button.type, "button", `${textOf(button)} is not type="button"`);
  }
  const [cancel, exportAndDelete, remove] = buttons;
  assert.ok(exportAndDelete.querySelector("svg.lucide-arrow-down-to-line"), "Export & delete has no download icon");
  assert.equal(cancel.querySelector("svg"), null);
  assert.equal(remove.querySelector("svg"), null);
  assert.equal(exportAndDelete.parentElement, remove.parentElement, "Export & delete and Delete aren't side by side");
  assert.notEqual(cancel.parentElement, remove.parentElement, "Cancel is grouped with the actions on the right");
  assert.ok(remove.classList.contains("bg-danger-strong"), "Delete isn't red");
  assert.equal(exportAndDelete.className, cancel.className, "Export & delete isn't styled like Cancel");
  await unmount();
});

test("Delete reads in white on red, and the export icon is sized and spaced as in the design", async () => {
  const { container, unmount } = await renderDialog(deleteDialogFixture);
  const [, exportAndDelete, remove] = container.querySelectorAll("button");
  assert.ok(remove.classList.contains("text-paper"), "Delete's label isn't pure white");
  assert.ok(exportAndDelete.classList.contains("gap-2"), "the export icon is too close to its label");
  assert.ok(exportAndDelete.querySelector("svg")?.classList.contains("size-3.5"), "the export icon is too big");
  await unmount();
});

test("Delete darkens on hover, so its white label stays readable", async () => {
  const { container, unmount } = await renderDialog(deleteDialogFixture);
  const [, , remove] = container.querySelectorAll("button");
  assert.ok(remove.classList.contains("hover:bg-danger-hover"), "Delete doesn't darken on hover");
  await unmount();
});

test("each button calls its own handler prop", async () => {
  const calls: string[] = [];
  const { container, unmount } = await renderDialog(deleteDialogFixture, {
    onCancel: () => calls.push("cancel"),
    onExportAndDelete: () => calls.push("export"),
    onDelete: () => calls.push("delete"),
  });
  const [cancel, exportAndDelete, remove] = container.querySelectorAll("button");
  await act(async () => cancel.click());
  assert.deepEqual(calls, ["cancel"]);
  await act(async () => exportAndDelete.click());
  assert.deepEqual(calls, ["cancel", "export"]);
  await act(async () => remove.click());
  assert.deepEqual(calls, ["cancel", "export", "delete"]);
  await unmount();
});

test("Export & delete is enabled unless exportAndDeleteDisabled is set", async () => {
  const { container, unmount } = await renderDialog(deleteDialogFixture);
  const [cancel, exportAndDelete, remove] = container.querySelectorAll("button");
  assert.equal(exportAndDelete.disabled, false);
  assert.equal(cancel.disabled, false);
  assert.equal(remove.disabled, false);
  await unmount();
});

test("with exportAndDeleteDisabled, Export & delete is disabled, looks it, and calls nothing", async () => {
  const calls: string[] = [];
  const { container, unmount } = await renderDialog(
    deleteDialogFixture,
    { onExportAndDelete: () => calls.push("export"), onDelete: () => calls.push("delete") },
    true,
  );
  const buttons = [...container.querySelectorAll("button")];
  assert.deepEqual(buttons.map(textOf), ["Cancel", "Export & delete", "Delete"]);
  const [cancel, exportAndDelete, remove] = buttons;
  assert.equal(exportAndDelete.disabled, true, "Export & delete isn't disabled");
  assert.equal(cancel.disabled, false, "Cancel is disabled");
  assert.equal(remove.disabled, false, "Delete is disabled");
  assert.ok(exportAndDelete.classList.contains("disabled:opacity-50"), "Export & delete doesn't look disabled");
  assert.ok(exportAndDelete.classList.contains("disabled:cursor-not-allowed"), "Export & delete's cursor doesn't say it is disabled");
  assert.equal(exportAndDelete.className, cancel.className, "Export & delete isn't styled like Cancel");
  await act(async () => exportAndDelete.click());
  assert.deepEqual(calls, []);
  await act(async () => remove.click());
  assert.deepEqual(calls, ["delete"]);
  await unmount();
});

for (const file of ["builder-delete-dialog.tsx", join("..", "confirm-dialog.tsx")]) {
  test(`${file} imports no store or navigation and touches no storage`, () => {
    const source = readFileSync(join(import.meta.dirname, file), "utf8");
    const imports = [...source.matchAll(/from "([^"]+)"/g)].map((match) => match[1]);
    const allowed = ["react", "lucide-react", "@/components/confirm-dialog", "@/lib/builder-fixture", "@/lib/delete-dialog-body"];
    assert.deepEqual(imports.filter((name) => !allowed.includes(name)), []);
    assert.doesNotMatch(source, /localStorage|sessionStorage|indexedDB|document\.cookie|window\.location|history\.|fetch\(/);
  });
}

test("with no error, the dialog shows no alert", async () => {
  const { container, unmount } = await renderDialog(deleteDialogFixture);
  assert.equal(container.querySelector('[role="alert"]'), null);
  await unmount();
});

test("with an error, the dialog shows it as an alert below the body, with the buttons unchanged", async () => {
  const { container, unmount } = await render(
    createElement(BuilderDeleteDialog, {
      ...deleteDialogFixture,
      onCancel: noop,
      onExportAndDelete: noop,
      onDelete: noop,
      error: "Couldn't export.",
    }),
  );
  const alert = container.querySelector('dialog [role="alert"]');
  assert.ok(alert, "no alert in the dialog");
  assert.equal(textOf(alert), "Couldn't export.");
  const body = bodyOf(container);
  assert.ok(body.compareDocumentPosition(alert) & window.Node.DOCUMENT_POSITION_FOLLOWING, "the alert is above the body");
  assert.deepEqual([...container.querySelectorAll("button")].map(textOf), ["Cancel", "Export & delete", "Delete"]);
  await unmount();
});

// The dialog's markup without its alert, with the generated ids numbered in order so two renders compare.
const markupWithoutAlert = (container: Element) => {
  const dialog = container.querySelector("dialog");
  assert.ok(dialog, "no dialog");
  const copy = dialog.cloneNode(true) as Element;
  copy.querySelector('[role="alert"]')?.remove();
  const ids = new Map([...copy.querySelectorAll("[id]")].map((element, index) => [element.id, `id-${index}`]));
  for (const element of [copy, ...copy.querySelectorAll("*")]) {
    for (const name of ["id", "aria-labelledby", "aria-describedby"]) {
      const value = element.getAttribute(name);
      if (value !== null) element.setAttribute(name, ids.get(value) ?? value);
    }
  }
  return copy.outerHTML;
};

test("with no error, the dialog holds the icon tile, the heading, the body and the button row, in that order", async () => {
  const { container, unmount } = await renderDialog(deleteDialogFixture);
  const dialog = container.querySelector("dialog");
  assert.ok(dialog, "no dialog");
  assert.deepEqual([...dialog.children].map((child) => child.tagName), ["SPAN", "H2", "P", "DIV"]);
  const row = dialog.lastElementChild;
  assert.deepEqual([...(row?.querySelectorAll("button") ?? [])].map(textOf), ["Cancel", "Export & delete", "Delete"]);
  await unmount();
});

test("an error adds only its alert: the rest of the dialog's markup is the same as without it", async () => {
  const plain = await renderDialog(deleteDialogFixture);
  const withError = await render(
    createElement(BuilderDeleteDialog, {
      ...deleteDialogFixture,
      onCancel: noop,
      onExportAndDelete: noop,
      onDelete: noop,
      error: "Couldn't export.",
    }),
  );
  const dialog = withError.container.querySelector("dialog");
  assert.ok(dialog, "no dialog");
  assert.deepEqual([...dialog.children].map((child) => child.tagName), ["SPAN", "H2", "P", "P", "DIV"]);
  assert.equal(markupWithoutAlert(withError.container), markupWithoutAlert(plain.container));
  await withError.unmount();
  await plain.unmount();
});

test("a long name is shown whole, and may wrap anywhere", async () => {
  const { container, unmount } = await renderDialog(deleteDialogLongNameFixture);
  const name = bodyOf(container).querySelector("strong");
  assert.ok(name, "no name in bold");
  assert.equal(name.textContent, deleteDialogLongNameFixture.fullName);
  assert.ok(name.classList.contains("wrap-anywhere"), "a long unbroken name would overflow the dialog");
  await unmount();
});
