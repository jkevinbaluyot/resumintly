import { after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { act, createElement, Fragment, type FunctionComponent, type ReactNode } from "react";
import { experienceEditorFixture, type ExperienceEntryProps } from "../../lib/editor-fixture.ts";
import { exampleResume } from "../../lib/example-resume.ts";
import type { EntrySectionEditorProps } from "../editor/editor-entry-list.tsx";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

const editorDir = join(import.meta.dirname, "..", "editor");

// The container, the store provider it reads from, the sortable list and move hook it uses, and the
// editor cards and forms it renders.
const modules = await loadComponents([
  join(import.meta.dirname, "builder-experience-editor.tsx"),
  join(import.meta.dirname, "..", "resume-store-provider.tsx"),
  ...["builder-sortable-list", "builder-sortable-row", "use-builder-move-buttons"].map((name) => join(import.meta.dirname, `${name}.tsx`)),
  ...readdirSync(editorDir)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(editorDir, file)),
]);
const BuilderExperienceEditor = modules["builder-experience-editor"].BuilderExperienceEditor as FunctionComponent<{ onMoveSection: () => void }>;
const ExperienceEditorCard = modules["editor-experience-card"].ExperienceEditorCard as FunctionComponent<EntrySectionEditorProps>;
const ExperienceEntryForm = modules["editor-experience-form"].ExperienceEntryForm as FunctionComponent<ExperienceEntryProps>;

const SortableList = modules["builder-sortable-list"].SortableList as FunctionComponent<Record<string, unknown>>;
const ResumeStoreProvider = modules["resume-store-provider"].ResumeStoreProvider as FunctionComponent<{
  children: ReactNode;
}>;

const noop = () => {};

after(closeDom);
afterEach(() => localStorage.clear());

// The container, reading the example resume from a fresh store, with the up and down buttons the section list gives it.
const renderEditor = () => render(createElement(ResumeStoreProvider, null, createElement(BuilderExperienceEditor, { onMoveSection: noop })));

// The button with this exact accessible name.
const buttonNamed = (container: HTMLElement, name: string) => {
  const button = container.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`);
  assert.ok(button, `there is no "${name}" button`);
  return button;
};

// Each chevron's accessible name and `aria-expanded`, in page order.
const chevronStates = (container: HTMLElement) =>
  [...container.querySelectorAll('button[aria-label^="Expand "], button[aria-label^="Collapse "]')].map(
    (button) => `${button.getAttribute("aria-label")}: ${button.getAttribute("aria-expanded")}`,
  );

// The markup with its generated ids (`useId`, which differ between renders) blanked out.
const withoutIds = (html: string) => html.replace(/ (id|for|aria-labelledby|aria-describedby)="[^"]*"/g, ' $1=""');

// The Experience card rendered on its own, sortable as the container's is and followed by its empty
// move status, with the given entry's form expanded if any.
const renderStandaloneCard = (expandedId?: string) => {
  const item = exampleResume.experience.items.find((candidate) => candidate.id === expandedId);
  return render(
    createElement(
      Fragment,
      null,
      createElement(ExperienceEditorCard, {
        ...experienceEditorFixture,
        expandedId,
        expandedSlot:
          item &&
          createElement(ExperienceEntryForm, {
            item,
            onFieldChange: noop,
            onBulletChange: noop,
            onAddBullet: noop,
            onRemoveBullet: noop,
            onMoveBullet: noop,
            onCollapse: noop,
            onRemove: noop,
            onMove: noop,
            sortableBullets: { List: (props: object) => createElement(SortableList, { ...props, itemName: "bullet" }), onMove: noop },
          }),
        sortable: { List: (props: object) => createElement(SortableList, { ...props, itemName: "experience entry" }), onMove: noop },
        onToggleVisible: noop,
        onMoveSection: noop,
        onExpand: noop,
        onMove: noop,
        onAdd: noop,
      }),
      createElement("p", { role: "status", className: "sr-only" }),
      createElement("p", { role: "status", className: "sr-only" }),
    ),
  );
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
  const { container, unmount } = await renderEditor();
  assert.equal(container.querySelectorAll("input").length, 0, "an entry's form is open");
  assert.equal(container.querySelectorAll('button[aria-label^="Expand "]').length, 4);
  await unmount();
});

test("clicking a collapsed row's chevron opens its form and focuses its Company field", async () => {
  const { container, unmount } = await renderEditor();
  const chevron = buttonNamed(container, "Expand Brightline Studio · Software Engineer");
  await act(async () => chevron.click());

  assert.deepEqual(
    [...container.querySelectorAll("h3")].map((heading) => textOf(heading)),
    ["Brightline Studio"],
    "the Brightline Studio form didn't open",
  );
  const company = inputLabelled(container, "Company");
  assert.equal((company as HTMLInputElement).value, "Brightline Studio");
  assert.ok(document.activeElement === company, "focus isn't on the Company field");
  await unmount();
});

test("opening another entry collapses the open one and focuses the new form's Company field", async () => {
  const { container, unmount } = await renderEditor();
  const first = buttonNamed(container, "Expand Brightline Studio · Software Engineer");
  await act(async () => first.click());
  const second = buttonNamed(container, "Expand Kalye Digital · Junior Web Developer");
  await act(async () => second.click());

  assert.deepEqual(
    [...container.querySelectorAll("h3")].map((heading) => textOf(heading)),
    ["Kalye Digital"],
    "Kalye Digital's form isn't the only one open",
  );
  assert.ok(
    container.querySelector('button[aria-label="Expand Brightline Studio · Software Engineer"]'),
    "Brightline Studio didn't collapse",
  );
  const company = inputLabelled(container, "Company");
  assert.equal((company as HTMLInputElement).value, "Kalye Digital");
  assert.ok(document.activeElement === company, "focus isn't on the Company field");
  await unmount();
});

test("clicking an open entry's collapse chevron closes its form and focuses its row's chevron", async () => {
  const { container, unmount } = await renderEditor();
  await act(async () => buttonNamed(container, "Expand Brightline Studio · Software Engineer").click());
  await act(async () => buttonNamed(container, "Collapse Brightline Studio").click());

  assert.equal(container.querySelectorAll("input").length, 0, "an entry's form is still open");
  const chevron = buttonNamed(container, "Expand Brightline Studio · Software Engineer");
  assert.ok(document.activeElement === chevron, "focus isn't on the row's chevron");
  await unmount();
});

test("collapsing an entry opened from another one focuses its own row's chevron", async () => {
  const { container, unmount } = await renderEditor();
  await act(async () => buttonNamed(container, "Expand Brightline Studio · Software Engineer").click());
  await act(async () => buttonNamed(container, "Expand Kalye Digital · Junior Web Developer").click());
  await act(async () => buttonNamed(container, "Collapse Kalye Digital").click());

  assert.equal(container.querySelectorAll("input").length, 0, "an entry's form is still open");
  const chevron = buttonNamed(container, "Expand Kalye Digital · Junior Web Developer");
  assert.ok(document.activeElement === chevron, "focus isn't on Kalye Digital's chevron");
  await unmount();
});

test("collapsing the last entry focuses the last row's chevron", async () => {
  const { container, unmount } = await renderEditor();
  await act(async () => buttonNamed(container, "Expand Freelance · Web Developer").click());
  await act(async () => buttonNamed(container, "Collapse Freelance").click());

  const chevron = buttonNamed(container, "Expand Freelance · Web Developer");
  assert.ok(document.activeElement === chevron, "focus isn't on Freelance's chevron");
  await unmount();
});

test("every chevron's aria-expanded matches whether its entry is open", async () => {
  const { container, unmount } = await renderEditor();
  assert.deepEqual(chevronStates(container), [
    "Expand Northwind Labs · Senior Frontend Engineer: false",
    "Expand Brightline Studio · Software Engineer: false",
    "Expand Kalye Digital · Junior Web Developer: false",
    "Expand Freelance · Web Developer: false",
  ]);

  await act(async () => buttonNamed(container, "Expand Kalye Digital · Junior Web Developer").click());
  assert.deepEqual(chevronStates(container), [
    "Expand Northwind Labs · Senior Frontend Engineer: false",
    "Expand Brightline Studio · Software Engineer: false",
    "Collapse Kalye Digital: true",
    "Expand Freelance · Web Developer: false",
  ]);

  await act(async () => buttonNamed(container, "Collapse Kalye Digital").click());
  assert.deepEqual(chevronStates(container), [
    "Expand Northwind Labs · Senior Frontend Engineer: false",
    "Expand Brightline Studio · Software Engineer: false",
    "Expand Kalye Digital · Junior Web Developer: false",
    "Expand Freelance · Web Developer: false",
  ]);
  await unmount();
});

test("the collapsed rows are drawn exactly as the Experience card draws them on its own", async () => {
  const { container, unmount } = await renderEditor();
  const standalone = await renderStandaloneCard();
  // The whole container, so a wrapper box around the card would fail this too.
  // `ok` rather than `equal`: a failed `equal` prints a diff of both pages of markup.
  assert.ok(
    withoutIds(container.innerHTML) === withoutIds(standalone.container.innerHTML),
    "the editor's collapsed card differs from the standalone card",
  );
  await standalone.unmount();
  await unmount();
});
