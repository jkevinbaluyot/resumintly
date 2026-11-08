import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, useState, type FunctionComponent } from "react";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

const modules = await loadComponents([join(import.meta.dirname, "builder-undo-toast.tsx")]);
const BuilderUndoToast = modules["builder-undo-toast"].BuilderUndoToast as FunctionComponent<{
  shown: boolean;
  backupSaved?: boolean;
  importSaved?: boolean;
  onUndo: () => void;
  onPauseChange?: (paused: boolean) => void;
}>;

after(closeDom);

test("the live region is there with no text while the toast is hidden", async () => {
  const { container, unmount } = await render(createElement(BuilderUndoToast, { shown: false, backupSaved: true, importSaved: true, onUndo: () => {} }));
  const status = container.querySelector('[role="status"]');
  assert.ok(status, "no live region");
  assert.equal(textOf(status), "");
  assert.equal(status.querySelector("button"), null);
  await unmount();
});

test("shown, it says the resume was imported inside the live region, with Undo import outside it", async () => {
  const { container, unmount } = await render(createElement(BuilderUndoToast, { shown: true, backupSaved: true, importSaved: true, onUndo: () => {} }));
  const status = container.querySelector('[role="status"]');
  assert.ok(status, "no live region");
  assert.ok(textOf(status).includes("Resume imported."));
  assert.equal(status.querySelector("button"), null, "the button is read out with the message");
  assert.equal(textOf(container.querySelector("button")), "Undo import");
  await unmount();
});

test("the Undo import button calls onUndo", async () => {
  let calls = 0;
  const { container, unmount } = await render(createElement(BuilderUndoToast, { shown: true, backupSaved: true, importSaved: true, onUndo: () => void (calls += 1) }));
  const button = container.querySelector("button");
  assert.ok(button, "no button");
  await act(async () => button.click());
  assert.equal(calls, 1);
  await unmount();
});

test("it says when the previous resume couldn't be backed up", async () => {
  const { container, unmount } = await render(
    createElement(BuilderUndoToast, { shown: true, backupSaved: false, importSaved: true, onUndo: () => {} }),
  );
  const status = container.querySelector('[role="status"]');
  assert.ok(status, "no live region");
  assert.ok(textOf(status).includes("Resume imported."));
  assert.ok(textOf(status).includes("Your previous resume couldn't be backed up in this browser"));
  await unmount();
});

test("it says when the imported resume couldn't be saved", async () => {
  const { container, unmount } = await render(
    createElement(BuilderUndoToast, { shown: true, backupSaved: true, importSaved: false, onUndo: () => {} }),
  );
  const status = container.querySelector('[role="status"]');
  assert.ok(status, "no live region");
  assert.ok(textOf(status).includes("Resume imported, but it couldn't be saved in this browser."));
  await unmount();
});

test("with a backup saved, it doesn't warn", async () => {
  const { container, unmount } = await render(
    createElement(BuilderUndoToast, { shown: true, backupSaved: true, importSaved: true, onUndo: () => {} }),
  );
  assert.ok(!textOf(container).includes("couldn't be backed up"));
  await unmount();
});

test("it reports a pause while focused or hovered, and its end once neither is", async () => {
  const calls: boolean[] = [];
  const { container, unmount } = await render(
    createElement(BuilderUndoToast, { shown: true, backupSaved: true, importSaved: true, onUndo: () => {}, onPauseChange: (paused) => void calls.push(paused) }),
  );
  const button = container.querySelector("button");
  const card = button?.parentElement;
  assert.ok(button && card);
  await act(async () => button.focus());
  await act(async () => card.dispatchEvent(new window.MouseEvent("mouseover", { bubbles: true })));
  await act(async () => card.dispatchEvent(new window.MouseEvent("mouseout", { bubbles: true, relatedTarget: document.body })));
  assert.deepEqual(calls, [true, true, true], "leaving with focus still inside ended the pause");
  await act(async () => button.blur());
  assert.deepEqual(calls, [true, true, true, false]);
  await unmount();
});

test("shown again under a pointer that hasn't moved, it reports a pause, as no mouseenter fires", async () => {
  const calls: boolean[] = [];
  let setShown: ((shown: boolean) => void) | undefined;
  const Host = () => {
    const [shown, set] = useState(true);
    setShown = set;
    return createElement(BuilderUndoToast, { shown, backupSaved: true, importSaved: true, onUndo: () => {}, onPauseChange: (paused) => void calls.push(paused) });
  };
  const { container, unmount } = await render(createElement(Host));
  const card = container.querySelector("button")?.parentElement;
  assert.ok(card && setShown);
  const show = setShown;
  await act(async () => card.dispatchEvent(new window.MouseEvent("mouseover", { bubbles: true })));
  await act(async () => show(false));
  calls.length = 0;
  // jsdom tracks no pointer, so the card is made to match :hover, as it does under a resting pointer.
  const matches = card.matches.bind(card);
  card.matches = (selector: string) => selector === ":hover" || matches(selector);
  await act(async () => show(true));
  assert.deepEqual(calls, [true], "the toast under the pointer wasn't paused");
  await unmount();
});
