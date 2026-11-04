import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { createElement, type FunctionComponent } from "react";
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
  DeleteDialogData & DeleteDialogEvents
>;

after(closeDom);

const noop = () => {};

// Renders the dialog with `data` and the given handlers (no-ops by default).
const renderDialog = (data: DeleteDialogData, events: Partial<DeleteDialogEvents> = {}) =>
  render(
    createElement(BuilderDeleteDialog, {
      ...data,
      onCancel: noop,
      onExportAndDelete: noop,
      onDelete: noop,
      ...events,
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

test("a long name is shown whole, and may wrap anywhere", async () => {
  const { container, unmount } = await renderDialog(deleteDialogLongNameFixture);
  const name = bodyOf(container).querySelector("strong");
  assert.ok(name, "no name in bold");
  assert.equal(name.textContent, deleteDialogLongNameFixture.fullName);
  assert.ok(name.classList.contains("wrap-anywhere"), "a long unbroken name would overflow the dialog");
  await unmount();
});
