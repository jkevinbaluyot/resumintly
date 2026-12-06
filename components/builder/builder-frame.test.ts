import { after, afterEach, beforeEach, mock, test, type Mock } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime.js";
import { Previewer, type Chunker } from "pagedjs";
import { act, createElement, StrictMode, useLayoutEffect, type Context, type FunctionComponent, type ReactElement, type ReactNode } from "react";
import { ACCENT_PRESETS } from "../../lib/accent-presets.ts";
import { createExampleResume } from "../../lib/example-resume.ts";
import { takeResumeDeleted } from "../../lib/deleted-notice.ts";
import {
  accentColorEditorFixtures,
  educationRows,
  experienceEditorFixture,
  experienceEntryFixtures,
  referenceRows,
  type EntryListEvents,
  type EntrySectionData,
  type ExperienceEntryProps,
  type ReferenceEntryProps,
  type ReferencesEditorEvents,
  type ReferencesSectionData,
  type SectionTitleRowEvents,
  type SortableListProps,
  type SortableItems,
  type SortableRowBinding,
} from "../../lib/editor-fixture.ts";
import { createEmptyResume, ResumeSchema } from "../../lib/resume-schema.ts";
import { AUTOSAVE_DELAY_MS, RESUME_BACKUP_KEY, RESUME_RECOVERY_KEY, RESUME_STORAGE_KEY, RESUME_STORE_VERSION } from "../../lib/resume-storage.ts";
import type { ResumeState } from "../../lib/resume-store.ts";
import { closeDom, loadComponents, render, textOf, typeInto, typeIntoTextArea } from "../test-dom.ts";

const componentsDir = join(import.meta.dirname, "..");
const templateDir = join(componentsDir, "harvard-template");
const editorDir = join(componentsDir, "editor");

// jsdom loads no fonts, so they are ready straight away. It has no `self`, where next/link
// schedules its prefetch, and no requestAnimationFrame, which Paged.js's queue keeps (and the
// fake split below never calls).
Object.defineProperty(document, "fonts", { value: { ready: Promise.resolve() } });
Object.assign(globalThis, { self: window, requestAnimationFrame: () => 0 });

// jsdom has no showModal() or close(), so these stand in for the browser's.
window.HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
  this.setAttribute("open", "");
};
window.HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
  this.removeAttribute("open");
};

// The frame, every component it renders, the paginator its preview loads, the store provider and
// the storage notice shown above the frame.
const modules = await loadComponents([
  join(componentsDir, "confirm-dialog.tsx"),
  ...["builder-frame", "builder-accent-color-editor", "builder-delete-dialog", "builder-education-editor", "builder-experience-editor", "builder-import-dialog", "builder-start-blank-dialog", "builder-tabs", "builder-undo-toast", "builder-header", "builder-header-editor", "builder-summary-editor", "builder-skills-editor", "builder-preview", "builder-paged-preview", "builder-preview-boundary", "builder-preview-toolbar", "builder-references-editor", "builder-resume-sheet", "builder-section-list", "builder-sortable-list", "builder-sortable-row", "builder-unsplit-resume", "section-rail", "use-builder-move-buttons", "use-builder-preview-zoom", "use-builder-print-title"].map(
    (name) => join(import.meta.dirname, `${name}.tsx`),
  ),
  join(componentsDir, "resume-store-provider.tsx"),
  join(componentsDir, "storage-notice.tsx"),
  join(componentsDir, "use-resume-file-picker.tsx"),
  ...readdirSync(templateDir)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(templateDir, file)),
  ...readdirSync(editorDir)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(editorDir, file)),
]);
const BuilderFrame = modules["builder-frame"].BuilderFrame as FunctionComponent;
const ResumeStoreProvider = modules["resume-store-provider"].ResumeStoreProvider as FunctionComponent<{
  children: ReactNode;
}>;
const useResumeStore = modules["resume-store-provider"].useResumeStore as <T>(selector: (state: ResumeState) => T) => T;
const StorageNotice = modules["storage-notice"].StorageNotice as FunctionComponent;

// How many pages Paged.js splits the resume into; jsdom can't lay out pages, so it is faked.
let pageCount = 1;
let failing = false;

beforeEach(() => {
  pageCount = 1;
  failing = false;
  mock.timers.enable({ apis: ["setTimeout"] });
  // Each split draws `pageCount` empty pages into its own pages area, or fails with `failing`.
  mock.method(Previewer.prototype, "preview", async function (this: Previewer, _content: Element, _sheets: unknown, renderTo: Element) {
    const area = document.createElement("div");
    const chunker: Chunker = {
      pages: [],
      total: pageCount,
      removePages: () => area.replaceChildren(),
      destroy: () => area.remove(),
    };
    this.chunker = chunker;
    this.polisher = { destroy: () => {} };
    for (let index = 0; index < pageCount; index += 1) {
      const element = document.createElement("div");
      area.append(element);
      chunker.pages.push({ element, removeListeners: () => {} });
    }
    renderTo.append(area);
    if (failing) throw new Error("layout failed");
    return chunker;
  });
});

afterEach(() => {
  mock.timers.reset();
  mock.restoreAll();
  localStorage.clear();
});

after(closeDom);

// Lets the lazy paginator load and the pagination's promises settle; setImmediate isn't mocked.
const settle = async () => {
  for (let round = 0; round < 5; round += 1) {
    await act(() => new Promise<void>((resolve) => setImmediate(resolve)));
  }
};

// Advances the fake clock by `ms` and lets what it starts settle.
const wait = async (ms: number) => {
  await act(async () => mock.timers.tick(ms));
  await settle();
};

// Focuses a drag handle, picks it up with Space, presses `keys` and drops it with Space, as a keyboard user drags.
const keyboardDrag = async (handle: HTMLElement, ...keys: string[]) => {
  handle.focus();
  const press = (code: string) =>
    act(async () => {
      handle.dispatchEvent(new window.KeyboardEvent("keydown", { bubbles: true, cancelable: true, code, key: code === "Space" ? " " : code }));
    });
  await press("Space");
  // dnd-kit listens for the arrow keys from a timeout set at pickup (1ms on the mocked clock).
  await wait(1);
  for (const key of keys) await press(key);
  await press("Space");
  await settle();
};

// The paths the frame sent the browser to through the App Router's router.
const pushed: string[] = [];
beforeEach(() => {
  pushed.length = 0;
});
const router = {
  push: (href: string) => void pushed.push(href),
  replace: () => {},
  back: () => {},
  forward: () => {},
  refresh: () => {},
  prefetch: () => {},
  bfcacheId: "test",
};

// Renders `element` inside the App Router's router, as the builder page is.
const renderInRouter = (element: ReactElement) => render(createElement(AppRouterContext.Provider, { value: router }, element));

// Renders the builder frame under the storage notice, as the builder page does, with a `type` function that edits the full name as the editor would
// and `fullName` and `resume` functions that read the full name and the whole resume from the store, and a `setSettings` function that
// changes the resume's settings through the store.
async function renderFrame({ strict = false } = {}) {
  let updateHeader: ResumeState["updateHeader"] | undefined;
  let updateSettings: ResumeState["updateSettings"] | undefined;
  let storedName: string | undefined;
  let storedResume: ResumeState["resume"] | undefined;
  const Probe = () => {
    updateHeader = useResumeStore((state) => state.updateHeader);
    updateSettings = useResumeStore((state) => state.updateSettings);
    storedName = useResumeStore((state) => state.resume.header.fullName);
    storedResume = useResumeStore((state) => state.resume);
    return null;
  };
  const page = createElement(ResumeStoreProvider, null, createElement(StorageNotice), createElement(BuilderFrame), createElement(Probe));
  const rendered = await renderInRouter(strict ? createElement(StrictMode, null, page) : page);
  await settle();
  const type =async (fullName: string) => {
    const update = updateHeader;
    assert.ok(update, "the store is not ready");
    await act(async () => update({ fullName }));
  };
  const setSettings = async (patch: Parameters<ResumeState["updateSettings"]>[0]) => {
    const update = updateSettings;
    assert.ok(update, "the store is not ready");
    await act(async () => update(patch));
  };
  const fullName = () => storedName;
  const resume = () => storedResume;
  return { ...rendered, type, setSettings, fullName, resume };
}

// The toolbar's page counter, "Page n of N".
const counter = (container: HTMLElement) => {
  const toolbar = container.querySelector('[aria-label="Preview controls"]');
  assert.ok(toolbar, "the frame has no preview toolbar");
  return textOf(toolbar).match(/Page \d+ of \d+/)?.[0];
};

// The dialog titled `title`; the frame renders one <dialog> per question it can ask.
const dialogNamed = (title: string) =>
  [...document.querySelectorAll("dialog")].find((dialog) => textOf(dialog.querySelector("h2")) === title);

test("the Editor pane's inputs show the design's values: the Header card, the skills and the accent hex, every entry collapsed", async () => {
  const { container, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  // The hidden colour picker behind the Custom swatch isn't one of the design's fields.
  const values = [...editor.querySelectorAll<HTMLInputElement>('input:not([type="color"])')].map((input) => input.value);
  assert.deepEqual(values, [
    "Alex Rivera",
    "alex.rivera@email.com",
    "+63 912 345 6789",
    "Manila, Philippines",
    "linkedin.com/in/alexrivera",
    "",
    "github.com/arivera",
    "",
    "Languages",
    "TypeScript",
    "JavaScript",
    "Python",
    "SQL",
    "Frameworks",
    "React",
    "Next.js",
    "Node.js",
    "Tailwind CSS",
    "Tools",
    "Git",
    "Docker",
    "Figma",
    "Netlify",
    "AWS",
    "#1F3A5F",
  ]);
  await unmount();
});

// The Editor pane's input tied to the label with this exact text.
const editorInput = (container: HTMLElement, name: string) => {
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  const label = [...editor.querySelectorAll("label")].find((candidate) => textOf(candidate) === name);
  assert.ok(label, `the Editor pane has no "${name}" label`);
  const input = label.control;
  assert.ok(input instanceof window.HTMLInputElement, `the "${name}" label isn't tied to an input`);
  return input;
};

// The Header card's four fields, in the card's order: label, header key and a value to type.
const headerFieldEdits = [
  { label: "Full name", key: "fullName", value: "Ada Lovelace" },
  { label: "Email", key: "email", value: "ada@example.com" },
  { label: "Contact number", key: "phone", value: "+44 20 7946 0000" },
  { label: "Location", key: "location", value: "London, UK" },
] as const;

// Types each of headerFieldEdits' values into its Header card field.
const typeHeaderFields = async (container: HTMLElement) => {
  for (const { label, value } of headerFieldEdits) {
    await typeInto(editorInput(container, label), value);
  }
};

// The values of the Header card's four fields, in the card's order.
const headerFieldValues = (container: HTMLElement) => headerFieldEdits.map(({ label }) => editorInput(container, label).value);

test("editing each of the Header card's four fields changes the matching header value in the store", async () => {
  const { container, resume, unmount } = await renderFrame();
  for (const { label, key, value } of headerFieldEdits) {
    await typeInto(editorInput(container, label), value);
    assert.equal(resume()?.header[key], value, `editing "${label}" didn't change header.${key}`);
  }
  assert.deepEqual(resume()?.header.links, createExampleResume().header.links, "editing the fields changed the links");
  assert.equal(editorInput(container, "Full name").value, "Ada Lovelace");
  await unmount();
});

test("clicking Add link adds an empty link row with a new id", async () => {
  const { container, resume, unmount } = await renderFrame();
  const before = resume()?.header.links ?? [];
  const button = [...container.querySelectorAll("button")].find((b) => textOf(b) === "Add link");
  assert.ok(button, "the Header card has no Add link button");
  await act(async () => button.click());
  const links = resume()?.header.links ?? [];
  assert.equal(links.length, before.length + 1);
  assert.deepEqual(links.slice(0, -1), before, "adding a link changed the existing links");
  const added = links.at(-1);
  assert.ok(added, "no link was added");
  assert.deepEqual(added, { id: added.id, url: "" });
  assert.ok(added.id, "the new link has no id");
  assert.ok(!before.some((link) => link.id === added.id), "the new link reuses an existing id");
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  const row = editor.querySelector(`input[aria-label="Link ${links.length} URL"]`);
  assert.ok(row instanceof window.HTMLInputElement, "the Editor pane shows no row for the new link");
  assert.equal(row.value, "");
  await unmount();
});

test("typing github.com/x into a link's URL input stores and autosaves it as typed", async () => {
  const { container, resume, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  const input = editor.querySelector('input[aria-label="Link 1 URL"]');
  assert.ok(input instanceof window.HTMLInputElement, "the Editor pane has no URL input for the first link");
  const id = resume()?.header.links[0]?.id;
  assert.ok(id, "the resume has no first link");

  await typeInto(input, "github.com/x");
  assert.equal(resume()?.header.links[0]?.url, "github.com/x", "the store didn't keep the URL as typed");
  assert.equal(resume()?.header.links[0]?.id, id, "the edit changed the link's id");
  assert.equal(input.value, "github.com/x");

  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { header: { links: { url: string }[] } } | null;
  assert.ok(saved, "nothing was saved");
  assert.equal(saved.header.links[0]?.url, "github.com/x", "the URL wasn't autosaved as typed");
  await unmount();
});

test("typing a link's label stores and autosaves it on that link, shows it in the preview and keeps the URL", async () => {
  const { container, resume, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  const preview = container.querySelector('section[aria-label="Preview"]');
  assert.ok(editor, "the frame has no Editor pane");
  assert.ok(preview, "the frame has no Preview pane");
  const input = editor.querySelector('input[aria-label="Link 2 label"]');
  assert.ok(input instanceof window.HTMLInputElement, "the Editor pane has no label input for the second link");
  const [first, before] = resume()?.header.links ?? [];
  assert.ok(first && before, "the resume has fewer than two links");

  await typeInto(input, "My GitHub");
  await settle();
  assert.deepEqual(resume()?.header.links, [first, { ...before, label: "My GitHub" }], "the store didn't set only that link's label");
  assert.equal(input.value, "My GitHub");
  assert.ok(textOf(preview).includes("My GitHub"), "the preview doesn't show the label");

  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { header: { links: { label?: string; url: string }[] } } | null;
  assert.ok(saved, "nothing was saved");
  assert.equal(saved.header.links[1]?.label, "My GitHub", "the label wasn't autosaved");
  assert.equal(saved.header.links[1]?.url, before.url, "the label edit changed the URL");
  await unmount();
});

test("typing not a url into a link's URL input warns under it, and still stores and autosaves it", async () => {
  const { container, resume, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  const input = editor.querySelector('input[aria-label="Link 1 URL"]');
  assert.ok(input instanceof window.HTMLInputElement, "the Editor pane has no URL input for the first link");

  await typeInto(input, "not a url");
  assert.equal(resume()?.header.links[0]?.url, "not a url", "the store didn't keep the URL");
  assert.equal(input.value, "not a url");
  const warning = document.getElementById(input.getAttribute("aria-describedby") ?? "");
  assert.ok(warning, "the URL input isn't described by a warning");
  assert.equal(input.nextElementSibling, warning, "the warning isn't under the URL input");
  assert.match(textOf(warning), /doesn't look like a web address/);

  await typeInto(input, "github.com/x");
  assert.equal(resume()?.header.links[0]?.url, "github.com/x", "the warning blocked a later edit");
  assert.equal(input.getAttribute("aria-describedby"), null, "the warning stayed after a good URL");
  assert.ok(!(input.nextElementSibling instanceof window.HTMLParagraphElement), "the warning text stayed after a good URL");

  await typeInto(input, "not a url");
  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { header: { links: { url: string }[] } } | null;
  assert.ok(saved, "nothing was saved");
  assert.equal(saved.header.links[0]?.url, "not a url", "the URL wasn't autosaved");
  await unmount();
});

test("typing an unsafe URL keeps the text in the input and warns it can't be saved, leaving the store as it was", async () => {
  const { container, resume, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  const input = editor.querySelector('input[aria-label="Link 1 URL"]');
  assert.ok(input instanceof window.HTMLInputElement, "the Editor pane has no URL input for the first link");
  const before = resume()?.header.links[0]?.url;
  assert.ok(before, "the resume has no first link");

  await typeInto(input, "javascript:alert(1)");
  assert.equal(input.value, "javascript:alert(1)", "the input snapped back to the stored URL");
  assert.equal(resume()?.header.links[0]?.url, before, "the store kept an unsafe URL");
  const warning = document.getElementById(input.getAttribute("aria-describedby") ?? "");
  assert.ok(warning, "the URL input isn't described by a warning");
  assert.match(textOf(warning), /can't be saved/);

  await typeInto(input, "github.com/x");
  assert.equal(input.value, "github.com/x");
  assert.equal(resume()?.header.links[0]?.url, "github.com/x", "a safe URL after an unsafe one wasn't stored");
  assert.equal(input.getAttribute("aria-describedby"), null, "the warning stayed after a safe URL");
  await unmount();
});

test("removing a link takes it out of the Editor, the preview and the autosaved resume", async () => {
  const { container, resume, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  const preview = container.querySelector('section[aria-label="Preview"]');
  assert.ok(editor, "the frame has no Editor pane");
  assert.ok(preview, "the frame has no Preview pane");
  const [kept, removed] = resume()?.header.links ?? [];
  assert.ok(kept && removed, "the resume has fewer than two links");
  assert.ok(textOf(preview).includes(removed.url), "the preview doesn't show the link before its removal");
  assert.ok(preview.querySelector(`a[href*="${removed.url}"]`), "the preview doesn't link to the URL before its removal");

  const button = editor.querySelector('button[aria-label="Remove link 2"]');
  assert.ok(button instanceof window.HTMLButtonElement, "the second link has no remove button");
  await act(async () => button.click());
  await settle();

  assert.deepEqual(resume()?.header.links, [kept], "the store didn't drop only the removed link");
  const urls = [...editor.querySelectorAll('input[aria-label^="Link "][aria-label$=" URL"]')].map((input) => (input as HTMLInputElement).value);
  assert.deepEqual(urls, [kept.url], "the Editor pane still shows the removed link's row");
  assert.ok(!textOf(preview).includes(removed.url), "the preview still shows the removed link");
  assert.equal(preview.querySelector(`a[href*="${removed.url}"]`), null, "the preview still links to the removed URL");
  assert.ok(preview.querySelector(`a[href*="${kept.url}"]`), "the preview lost the kept link");

  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { header: { links: { id: string }[] } } | null;
  assert.ok(saved, "nothing was saved");
  assert.deepEqual(
    saved.header.links.map((link) => link.id),
    [kept.id],
    "the removal wasn't autosaved",
  );
  await unmount();
});

test("moving a link down swaps it with the next one in the Editor, the preview and the autosaved resume", async () => {
  const { container, resume, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  const preview = container.querySelector('section[aria-label="Preview"]');
  assert.ok(editor, "the frame has no Editor pane");
  assert.ok(preview, "the frame has no Preview pane");
  const [first, second, ...rest] = resume()?.header.links ?? [];
  assert.ok(first && second, "the resume has fewer than two links");
  assert.ok(textOf(preview).indexOf(first.url) < textOf(preview).indexOf(second.url), "the preview doesn't start in order");

  const button = editor.querySelector('button[aria-label="Move link 1 down"]');
  assert.ok(button instanceof window.HTMLButtonElement, "the first link has no move down button");
  await act(async () => button.click());
  await settle();

  assert.deepEqual(resume()?.header.links, [second, first, ...rest], "the store didn't swap the first two links");
  const urls = [...editor.querySelectorAll('input[aria-label^="Link "][aria-label$=" URL"]')].map((input) => (input as HTMLInputElement).value);
  assert.deepEqual(urls, [second, first, ...rest].map((link) => link.url), "the Editor pane didn't swap the rows");
  const previewText = textOf(preview);
  assert.ok(previewText.includes(first.url), "the preview lost the moved link");
  assert.ok(previewText.indexOf(second.url) < previewText.indexOf(first.url), "the preview didn't swap the links");

  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { header: { links: { id: string }[] } } | null;
  assert.ok(saved, "nothing was saved");
  assert.deepEqual(
    saved.header.links.map((link) => link.id),
    [second, first, ...rest].map((link) => link.id),
    "the move wasn't autosaved",
  );
  await unmount();
});

test("moving a link to the top or the bottom with its buttons keeps focus on that link's other move button", async () => {
  const { container, resume, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  const count = resume()?.header.links.length ?? 0;
  assert.ok(count >= 2, "the resume has fewer than two links");
  const moveButton = (label: string) => {
    const button = editor.querySelector(`button[aria-label="${label}"]`);
    assert.ok(button instanceof window.HTMLButtonElement, `the Editor pane has no "${label}" button`);
    return button;
  };

  const up = moveButton("Move link 2 up");
  up.focus();
  await act(async () => up.click());
  await settle();
  assert.ok(up.disabled, "the link moved to the top can still move up");
  assert.ok(document.activeElement === moveButton("Move link 1 down"), "focus didn't move to the top link's move down button");

  const down = moveButton(`Move link ${count - 1} down`);
  down.focus();
  await act(async () => down.click());
  await settle();
  assert.ok(down.disabled, "the link moved to the bottom can still move down");
  assert.ok(document.activeElement === moveButton(`Move link ${count} up`), "focus didn't move to the bottom link's move up button");
  await unmount();
});

// Clicks "Add link" until the resume has at least three links, so one has a link on each side.
const addThirdLink = async (editor: Element, resume: () => { header: { links: unknown[] } } | null | undefined) => {
  const add = [...editor.querySelectorAll("button")].find((button) => button.textContent?.includes("Add link"));
  assert.ok(add, 'the Editor pane has no "Add link" button');
  while ((resume()?.header.links.length ?? 0) < 3) {
    await act(async () => add.click());
    await settle();
  }
};

// Moves away from the ends, which disable no button: focus stays on the clicked button as its row moves.
test("moving a link down with its button, not to the bottom, keeps focus on that button", async () => {
  const { container, resume, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  await addThirdLink(editor, resume);
  const down = editor.querySelector('button[aria-label="Move link 1 down"]');
  assert.ok(down instanceof window.HTMLButtonElement, "the first link has no move down button");

  down.focus();
  await act(async () => down.click());
  await settle();

  assert.equal(down.getAttribute("aria-label"), "Move link 2 down", "the clicked button isn't the moved link's");
  assert.ok(document.activeElement === down, "focus left the moved link's move down button");
  await unmount();
});

test("moving a link up with its button, not to the top, keeps focus on that button", async () => {
  const { container, resume, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  await addThirdLink(editor, resume);
  const count = resume()?.header.links.length ?? 0;
  const up = editor.querySelector(`button[aria-label="Move link ${count} up"]`);
  assert.ok(up instanceof window.HTMLButtonElement, "the last link has no move up button");

  up.focus();
  await act(async () => up.click());
  await settle();

  assert.equal(up.getAttribute("aria-label"), `Move link ${count - 1} up`, "the clicked button isn't the moved link's");
  assert.ok(document.activeElement === up, "focus left the moved link's move up button");
  await unmount();
});

// The Editor pane's button labelled `label`.
const editorButton = (editor: Element, label: string) => {
  const button = editor.querySelector(`button[aria-label="${label}"]`);
  assert.ok(button instanceof window.HTMLButtonElement, `the Editor pane has no "${label}" button`);
  return button;
};

test("removing a middle link with its focused Remove button moves focus to the next link's Remove button", async () => {
  const { container, resume, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  await addThirdLink(editor, resume);
  const remove = editorButton(editor, "Remove link 2");
  const next = editorButton(editor, "Remove link 3");

  remove.focus();
  await act(async () => remove.click());
  await settle();

  assert.equal(next.getAttribute("aria-label"), "Remove link 2", "the next link didn't take the removed link's place");
  assert.ok(document.activeElement === next, "focus didn't move to the next link's Remove button");
  await unmount();
});

test("removing the last link with its focused Remove button moves focus to the previous link's Remove button", async () => {
  const { container, resume, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  const count = resume()?.header.links.length ?? 0;
  assert.ok(count >= 2, "the resume has fewer than two links");
  const remove = editorButton(editor, `Remove link ${count}`);
  const previous = editorButton(editor, `Remove link ${count - 1}`);

  remove.focus();
  await act(async () => remove.click());
  await settle();

  assert.equal(resume()?.header.links.length, count - 1, "the last link wasn't removed");
  assert.ok(document.activeElement === previous, "focus didn't move to the previous link's Remove button");
  await unmount();
});

test('removing the only link with its focused Remove button moves focus to "Add link"', async () => {
  const { container, resume, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  while ((resume()?.header.links.length ?? 0) > 1) {
    const extra = editorButton(editor, "Remove link 2");
    await act(async () => extra.click());
    await settle();
  }
  const remove = editorButton(editor, "Remove link 1");

  remove.focus();
  await act(async () => remove.click());
  await settle();

  assert.equal(resume()?.header.links.length, 0, "the only link wasn't removed");
  const add = [...editor.querySelectorAll("button")].find((button) => button.textContent?.includes("Add link"));
  assert.ok(add, 'the Editor pane has no "Add link" button');
  assert.ok(document.activeElement === add, 'focus didn\'t move to "Add link"');
  await unmount();
});

test("moving a link with its button is announced in a live region", async () => {
  const { container, resume, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  const count = resume()?.header.links.length ?? 0;
  assert.ok(count >= 2, "the resume has fewer than two links");
  const down = editor.querySelector('button[aria-label="Move link 1 down"]');
  assert.ok(down instanceof window.HTMLButtonElement, "the first link has no move down button");

  await act(async () => down.click());
  await settle();

  const statuses = [...editor.querySelectorAll('[role="status"]')].map((region) => region.textContent);
  assert.ok(statuses.includes(`Moved link 1 to position 2 of ${count}.`), `no status in the Editor pane announces the move: ${statuses.join(" | ")}`);
  await unmount();
});

// A live region reads out only a change to its text: the same move twice must still change it.
test("the same link move made twice with the buttons changes the status text both times", async () => {
  const { container, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  const moveFirstDown = async () => {
    const down = editor.querySelector('button[aria-label="Move link 1 down"]');
    assert.ok(down instanceof window.HTMLButtonElement, "the first link has no move down button");
    await act(async () => down.click());
    await settle();
    return [...editor.querySelectorAll('[role="status"]')].map((region) => region.textContent ?? "");
  };
  const first = await moveFirstDown();
  const second = await moveFirstDown();
  assert.notDeepEqual(second, first, "the second move left every status unchanged");
  assert.ok(
    second.some((status) => status.trim() === first.find((text) => text.startsWith("Moved link"))),
    `the second move isn't announced as the same move: ${second.join(" | ")}`,
  );
  await unmount();
});

// The buttons' status must not keep a move that later edits made stale, and must announce the next one.
const moveFirstLinkDown = async (editor: Element) => {
  const down = editor.querySelector('button[aria-label="Move link 1 down"]');
  assert.ok(down instanceof window.HTMLButtonElement, "the first link has no move down button");
  await act(async () => down.click());
  await settle();
};
const buttonMoveStatuses = (editor: Element) => [...editor.querySelectorAll('p[role="status"]')].map((region) => region.textContent ?? "");

test("removing a link clears the status of an earlier button move, and the next move is announced", async () => {
  const { container, resume, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  await addThirdLink(editor, resume);
  await moveFirstLinkDown(editor);
  assert.ok(buttonMoveStatuses(editor).some((status) => status.startsWith("Moved link")), "the button move wasn't announced");

  const remove = editor.querySelector('button[aria-label="Remove link 3"]');
  assert.ok(remove instanceof window.HTMLButtonElement, "the third link has no remove button");
  await act(async () => remove.click());
  await settle();
  const statuses = buttonMoveStatuses(editor);
  assert.ok(!statuses.some((status) => status.includes("Moved link")), `a status still holds the old move: ${statuses.join(" | ")}`);

  await moveFirstLinkDown(editor);
  const count = resume()?.header.links.length ?? 0;
  assert.ok(buttonMoveStatuses(editor).includes(`Moved link 1 to position 2 of ${count}.`), "the next button move wasn't announced");
  await wait(AUTOSAVE_DELAY_MS);
  await unmount();
});

test("dragging a link clears the status of an earlier button move", async () => {
  const { container, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  await moveFirstLinkDown(editor);
  assert.ok(buttonMoveStatuses(editor).some((status) => status.startsWith("Moved link")), "the button move wasn't announced");

  // jsdom lays nothing out, so each link row gets a box, stacked 40px apart.
  const rows = [...editor.querySelectorAll('button[aria-label^="Drag link "]')].map((handle) => handle.closest("li"));
  rows.forEach((row, index) => {
    assert.ok(row, "a drag handle is outside a row");
    row.getBoundingClientRect = () => new window.DOMRect(0, index * 40, 200, 40);
  });
  const handle = editor.querySelector('button[aria-label="Drag link 1"]');
  assert.ok(handle, "the first link has no drag handle");
  await act(async () => {
    handle.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, button: 0, clientX: 100, clientY: 20 }));
  });
  await act(async () => {
    document.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 100, clientY: 40 }));
    document.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 100, clientY: 60 }));
  });
  await act(async () => {
    document.dispatchEvent(new window.MouseEvent("mouseup", { bubbles: true, button: 0, clientX: 100, clientY: 60 }));
  });
  await settle();

  const statuses = buttonMoveStatuses(editor);
  assert.ok(!statuses.some((status) => status.includes("Moved link")), `a status still holds the old move: ${statuses.join(" | ")}`);
  // Lets the drag's autosave run before unmounting: left pending, it broke a later keyboard bullet drag test.
  await wait(AUTOSAVE_DELAY_MS);
  await unmount();
});

test("dragging a link's handle onto the next link swaps them in the Editor, the preview and the autosaved resume", async () => {
  const { container, resume, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  const preview = container.querySelector('section[aria-label="Preview"]');
  assert.ok(editor, "the frame has no Editor pane");
  assert.ok(preview, "the frame has no Preview pane");
  const [first, second, ...rest] = resume()?.header.links ?? [];
  assert.ok(first && second, "the resume has fewer than two links");
  assert.ok(textOf(preview).indexOf(first.url) < textOf(preview).indexOf(second.url), "the preview doesn't start in order");
  // jsdom lays nothing out, so each link row gets a box, stacked 40px apart.
  const rows = [...editor.querySelectorAll('button[aria-label^="Drag link "]')].map((handle) => handle.closest("li"));
  rows.forEach((row, index) => {
    assert.ok(row, "a drag handle is outside a row");
    row.getBoundingClientRect = () => new window.DOMRect(0, index * 40, 200, 40);
  });
  const handle = editor.querySelector('button[aria-label="Drag link 1"]');
  assert.ok(handle, "the first link has no drag handle");

  await act(async () => {
    handle.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, button: 0, clientX: 100, clientY: 20 }));
  });
  await act(async () => {
    document.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 100, clientY: 40 }));
    document.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 100, clientY: 60 }));
  });
  await act(async () => {
    document.dispatchEvent(new window.MouseEvent("mouseup", { bubbles: true, button: 0, clientX: 100, clientY: 60 }));
  });
  await settle();

  assert.deepEqual(resume()?.header.links, [second, first, ...rest], "the store didn't swap the first two links");
  const urls = [...editor.querySelectorAll('input[aria-label^="Link "][aria-label$=" URL"]')].map((input) => (input as HTMLInputElement).value);
  assert.deepEqual(urls, [second, first, ...rest].map((link) => link.url), "the Editor pane didn't swap the rows");
  const previewText = textOf(preview);
  assert.ok(previewText.includes(first.url), "the preview lost the dragged link");
  assert.ok(previewText.indexOf(second.url) < previewText.indexOf(first.url), "the preview didn't swap the links");

  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { header: { links: { id: string }[] } } | null;
  assert.ok(saved, "nothing was saved");
  assert.deepEqual(
    saved.header.links.map((link) => link.id),
    [second, first, ...rest].map((link) => link.id),
    "the drag wasn't autosaved",
  );
  await unmount();
});

test("picking up a link's handle with Space and moving it down with the arrow keys swaps the links everywhere", async () => {
  const { container, resume, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  const preview = container.querySelector('section[aria-label="Preview"]');
  assert.ok(editor, "the frame has no Editor pane");
  assert.ok(preview, "the frame has no Preview pane");
  const [first, second, ...rest] = resume()?.header.links ?? [];
  assert.ok(first && second, "the resume has fewer than two links");
  assert.ok(textOf(preview).indexOf(first.url) < textOf(preview).indexOf(second.url), "the preview doesn't start in order");
  // jsdom lays nothing out, so each link row gets a box, stacked 40px apart.
  const rows = [...editor.querySelectorAll('button[aria-label^="Drag link "]')].map((handle) => handle.closest("li"));
  rows.forEach((row, index) => {
    assert.ok(row, "a drag handle is outside a row");
    row.getBoundingClientRect = () => new window.DOMRect(0, index * 40, 200, 40);
  });
  const handle = editor.querySelector('button[aria-label="Drag link 1"]');
  assert.ok(handle instanceof window.HTMLButtonElement, "the first link has no drag handle");
  handle.focus();
  const press = (code: string) =>
    act(async () => {
      handle.dispatchEvent(new window.KeyboardEvent("keydown", { bubbles: true, cancelable: true, code, key: code === "Space" ? " " : code }));
    });

  await press("Space");
  // dnd-kit listens for the arrow keys from a timeout set at pickup (1ms on the mocked clock).
  await wait(1);
  await press("ArrowDown");
  await press("Space");
  await settle();

  assert.deepEqual(resume()?.header.links, [second, first, ...rest], "the store didn't swap the first two links");
  const urls = [...editor.querySelectorAll('input[aria-label^="Link "][aria-label$=" URL"]')].map((input) => (input as HTMLInputElement).value);
  assert.deepEqual(urls, [second, first, ...rest].map((link) => link.url), "the Editor pane didn't swap the rows");
  const previewText = textOf(preview);
  assert.ok(previewText.includes(first.url), "the preview lost the moved link");
  assert.ok(previewText.indexOf(second.url) < previewText.indexOf(first.url), "the preview didn't swap the links");
  const moved = editor.querySelector('button[aria-label="Drag link 2"]');
  assert.ok(document.activeElement === handle && moved === handle, "focus didn't stay on the moved link's handle");
  const liveRegion = document.querySelector('[id^="DndLiveRegion"][aria-live]');
  assert.equal(liveRegion?.textContent, `Dropped link 1 at position 2 of ${rest.length + 2}.`, "the drop wasn't announced as a link");

  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { header: { links: { id: string }[] } } | null;
  assert.ok(saved, "nothing was saved");
  assert.deepEqual(
    saved.header.links.map((link) => link.id),
    [second, first, ...rest].map((link) => link.id),
    "the keyboard move wasn't autosaved",
  );
  await unmount();
});

test("typing a name in the Header card shows it in the preview and autosaves it", async () => {
  const { container, unmount } = await renderFrame();
  const preview = container.querySelector('section[aria-label="Preview"]');
  assert.ok(preview, "the frame has no Preview pane");
  assert.doesNotMatch(textOf(preview), /Ada Lovelace/);

  await typeInto(editorInput(container, "Full name"), "Ada Lovelace");
  await settle();
  assert.match(textOf(preview), /Ada Lovelace/, "the preview didn't show the typed name");

  await wait(AUTOSAVE_DELAY_MS);
  const saved = ResumeSchema.safeParse(savedResume());
  assert.ok(saved.success, "nothing valid was saved");
  assert.equal(saved.data.header.fullName, "Ada Lovelace", "the typed name wasn't autosaved");
  await unmount();
});

test("after a reload, the Header card's four fields show the values typed before it", async () => {
  const first = await renderFrame();
  await typeHeaderFields(first.container);
  await wait(AUTOSAVE_DELAY_MS);
  await first.unmount();

  const { container, unmount } = await renderFrame();
  assert.deepEqual(headerFieldValues(container), headerFieldEdits.map(({ value }) => value));
  await unmount();
});

test("until the saved resume is read back, the Editor pane shows a loading status, not the Header card", async () => {
  const resume = createExampleResume();
  resume.header = { ...resume.header, fullName: "Saved Name", email: "saved@example.com", phone: "+1 555 0100", location: "Lisbon, Portugal" };
  localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify({ state: { resume }, version: RESUME_STORE_VERSION }));

  // Layout effects run before the provider's effect that reads the saved resume back, so this
  // sees the Editor pane while the store still holds the example resume.
  let inputsWhileLoading: number | undefined;
  let loadingStatus: Element | null = null;
  const CheckWhileLoading = () => {
    useLayoutEffect(() => {
      const editor = document.querySelector('section[aria-label="Editor"]');
      // Only the Header card's: it is the one that shows the loading status.
      inputsWhileLoading = [...(editor?.querySelectorAll("input") ?? [])].filter(
        (input) => input.closest("section")?.querySelector("h2")?.textContent === "Header",
      ).length;
      loadingStatus = editor?.querySelector('[role="status"][aria-label="Loading resume editor"]') ?? null;
    }, []);
    return null;
  };
  const { container, unmount } = await renderInRouter(
    createElement(ResumeStoreProvider, null, createElement(BuilderFrame), createElement(CheckWhileLoading)),
  );
  await settle();
  assert.equal(inputsWhileLoading, 0, "the Header card showed before the saved resume was read back");
  assert.ok(loadingStatus, "the Editor pane had no loading status before the saved resume was read back");
  assert.deepEqual(headerFieldValues(container), ["Saved Name", "saved@example.com", "+1 555 0100", "Lisbon, Portugal"]);
  await unmount();
});

test("the Editor pane shows the Header, Summary, Education, Experience, Skills, References and Style · Accent colour cards, in order", async () => {
  const { container, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  assert.deepEqual(
    [...editor.querySelectorAll("section h2")].map((heading) => textOf(heading)),
    ["Header", "Summary", "Education", "Experience", "Skills", "References", "Style · Accent colour"],
  );
  const switches = [...editor.querySelectorAll('[role="switch"]')];
  assert.deepEqual(
    switches.map((control) => [control.getAttribute("aria-label"), control.getAttribute("aria-checked")]),
    [
      ["Show Summary", "true"],
      ["Show Education", "true"],
      ["Show Experience", "true"],
      ["Show Skills", "true"],
      ["Show References", "true"],
    ],
  );
  await unmount();
});

test("the Editor pane draws the middle cards in the saved section order, between Header and References, with Style · Accent colour last", async () => {
  const { container, setSettings, unmount } = await renderFrame();
  await setSettings({ sectionOrder: ["skills", "experience", "summary", "education"] });
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  assert.deepEqual(
    [...editor.querySelectorAll("section h2")].map((heading) => textOf(heading)),
    ["Header", "Skills", "Experience", "Summary", "Education", "References", "Style · Accent colour"],
  );
  await unmount();
});

test("the Header and References cards sit outside the section list and their title rows have no drag handle or move buttons", async () => {
  const { container, unmount } = await renderFrame();
  assert.ok(editorCard(container, "Summary").closest("li"), "the Summary card is not in the section list");
  for (const title of ["Header", "References"]) {
    const card = editorCard(container, title);
    assert.ok(!card.closest("li"), `the ${title} card is a sortable item`);
    const row = card.querySelector("h2")?.parentElement;
    assert.ok(row, `the ${title} card has no title row`);
    assert.ok(!row.querySelector("svg.lucide-grip-vertical"), `the ${title} row has a drag handle`);
    const names = [...row.querySelectorAll("button")].map((button) => button.getAttribute("aria-label") ?? textOf(button));
    assert.ok(!names.some((name) => /^(Drag|Move) /.test(name)), `the ${title} row has a drag or move button: ${names.join(", ")}`);
  }
  await unmount();
});

test("each middle section card is the direct content of its own item in one section list", async () => {
  const { container, unmount } = await renderFrame();
  const items = ["Summary", "Education", "Experience", "Skills"].map((title) => {
    const card = editorCard(container, title);
    const item = card.parentElement;
    assert.ok(item?.tagName === "LI", `the ${title} card isn't the direct content of a list item`);
    // Beside the card, only its editor's move announcements: the list adds no title row or wrapper of its own.
    const others = [...item.children].filter((child) => child !== card).map((child) => `${child.tagName}[role=${child.getAttribute("role")}]`);
    assert.ok(others.every((other) => other === "P[role=status]"), `the ${title} card's list item holds more than the card: ${others.join(", ")}`);
    return item;
  });
  const list = items[0].parentElement;
  assert.ok(list?.tagName === "UL" && items.every((item) => item.parentElement === list), "the middle cards aren't items of one list");
  assert.equal(list.children.length, 4, "the section list holds more than the four middle cards");
  await unmount();
});

// The Editor pane's middle card headings (between Header and References, Style), and the preview's section headings, in order.
const editorSections = (container: HTMLElement) =>
  [...container.querySelectorAll('section[aria-label="Editor"] section h2')].map((heading) => textOf(heading)).slice(1, -2);
const previewSections = (container: HTMLElement) =>
  [...container.querySelectorAll('section[aria-label="Preview"] h2')].map((heading) => textOf(heading));

// Asserts Skills now sits above Experience in the store, the Editor pane, the preview and the autosaved resume.
const assertSkillsAboveExperience = async (container: HTMLElement, resume: () => ResumeState["resume"] | undefined) => {
  const order = ["summary", "education", "skills", "experience"];
  assert.deepEqual(resume()?.settings.sectionOrder, order, "the store didn't move Skills above Experience");
  assert.deepEqual(editorSections(container), ["Summary", "Education", "Skills", "Experience"], "the Editor pane didn't move the Skills card");
  const preview = previewSections(container);
  assert.ok(preview.indexOf("Skills") !== -1 && preview.indexOf("Skills") < preview.indexOf("Experience"), `the preview didn't move Skills: ${preview.join(", ")}`);
  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { settings: { sectionOrder: string[] } } | null;
  assert.deepEqual(saved?.settings.sectionOrder, order, "the new section order wasn't autosaved");
};

test("moving Skills up with its button puts it above Experience in the store, the Editor, the preview and the autosave, announced as a section", async () => {
  const { container, resume, unmount } = await renderFrame();
  assert.deepEqual(resume()?.settings.sectionOrder, ["summary", "education", "experience", "skills"], "the resume doesn't start with Skills after Experience");
  const preview = previewSections(container);
  assert.ok(preview.indexOf("Experience") < preview.indexOf("Skills"), `the preview doesn't start with Experience above Skills: ${preview.join(", ")}`);

  await act(async () => cardButton(container, "Skills", "Move Skills up").click());
  await settle();

  const statuses = [...container.querySelectorAll('section[aria-label="Editor"] [role="status"]')].map((region) => region.textContent);
  assert.ok(statuses.includes("Moved section 4 to position 3 of 4."), `no status announces the section move: ${statuses.join(" | ")}`);
  await assertSkillsAboveExperience(container, resume);
  await unmount();
});

// Picks up Skills' title grip with Space, moves it up one place with the arrow keys and drops it.
const dragSkillsUpWithKeys = async (container: HTMLElement) => {
  // jsdom lays nothing out, so each section's row gets a box, stacked 300px apart.
  for (const [index, title] of ["Summary", "Education", "Experience", "Skills"].entries()) {
    const row = cardButton(container, title, `Drag ${title}`).closest("li");
    assert.ok(row, `the ${title} drag handle is outside a row`);
    row.getBoundingClientRect = () => new window.DOMRect(0, index * 300, 400, 300);
  }
  const handle = cardButton(container, "Skills", "Drag Skills");
  handle.focus();
  const press = (code: string) =>
    act(async () => {
      handle.dispatchEvent(new window.KeyboardEvent("keydown", { bubbles: true, cancelable: true, code, key: code === "Space" ? " " : code }));
    });

  await press("Space");
  // dnd-kit listens for the arrow keys from a timeout set at pickup (1ms on the mocked clock).
  await wait(1);
  await press("ArrowUp");
  await press("Space");
  await settle();
};

test("picking up Skills' title grip with Space and moving it up with the arrow keys puts it above Experience everywhere", async () => {
  const { container, resume, unmount } = await renderFrame();
  await dragSkillsUpWithKeys(container);

  const announced = [...document.querySelectorAll('[id^="DndLiveRegion"][aria-live]')].map((region) => region.textContent);
  assert.ok(announced.includes("Dropped section 4 at position 3 of 4."), `the drop wasn't announced as a section: ${announced.join(" | ")}`);
  await assertSkillsAboveExperience(container, resume);
  await unmount();
});

test("the first middle section's up button and the last one's down button are disabled, the others enabled", async () => {
  const { container, unmount } = await renderFrame();
  assert.equal(cardButton(container, "Summary", "Move Summary up").disabled, true, "Summary's up button isn't disabled");
  assert.equal(cardButton(container, "Summary", "Move Summary down").disabled, false, "Summary's down button is disabled");
  assert.equal(cardButton(container, "Skills", "Move Skills up").disabled, false, "Skills' up button is disabled");
  assert.equal(cardButton(container, "Skills", "Move Skills down").disabled, true, "Skills' down button isn't disabled");
  for (const title of ["Education", "Experience"]) {
    assert.equal(cardButton(container, title, `Move ${title} up`).disabled, false, `${title}'s up button is disabled`);
    assert.equal(cardButton(container, title, `Move ${title} down`).disabled, false, `${title}'s down button is disabled`);
  }
  await unmount();
});

// Switches Skills off with its card's "Show Skills" switch and returns the switch.
const hideSkills = async (container: HTMLElement) => {
  const toggle = editorCard(container, "Skills").querySelector('[role="switch"][aria-label="Show Skills"]');
  assert.ok(toggle instanceof window.HTMLElement, 'the Skills card has no "Show Skills" switch');
  await act(async () => toggle.click());
  await settle();
  assert.ok(!previewSections(container).includes("Skills"), "the preview still shows the hidden Skills section");
  // node:test's mock timers skip a no-delay setTimeout (dnd-kit's keydown attach) while another timer is pending, so let the autosave run first.
  await wait(AUTOSAVE_DELAY_MS);
  return toggle;
};

// Asserts the hidden Skills section moved above Experience in the store and the Editor pane, still hidden, and its controls still work.
const assertHiddenSkillsAboveExperience = (container: HTMLElement, resume: () => ResumeState["resume"] | undefined, toggle: HTMLElement) => {
  assert.deepEqual(resume()?.settings.sectionOrder, ["summary", "education", "skills", "experience"], "the store didn't move the hidden Skills section");
  assert.deepEqual(editorSections(container), ["Summary", "Education", "Skills", "Experience"], "the Editor pane didn't move the hidden Skills card");
  assert.equal(resume()?.skills.visible, false, "moving Skills showed it in the store");
  assert.equal(toggle.getAttribute("aria-checked"), "false", "moving Skills switched it back on");
  assert.ok(!previewSections(container).includes("Skills"), "moving Skills showed it in the preview");
  assert.equal(cardButton(container, "Skills", "Drag Skills").disabled, false, "the hidden Skills card's drag handle is disabled");
  assert.equal(cardButton(container, "Skills", "Move Skills up").disabled, false, "the hidden Skills card's up button is disabled");
  assert.equal(cardButton(container, "Skills", "Move Skills down").disabled, false, "the hidden Skills card's down button is disabled");
};

test("a hidden section moves with its up button, stays hidden, and shows in its new place when switched back on", async () => {
  const { container, resume, unmount } = await renderFrame();
  const toggle = await hideSkills(container);

  await act(async () => cardButton(container, "Skills", "Move Skills up").click());
  await settle();
  assertHiddenSkillsAboveExperience(container, resume, toggle);

  await act(async () => toggle.click());
  await settle();
  const preview = previewSections(container);
  assert.ok(preview.indexOf("Skills") !== -1 && preview.indexOf("Skills") < preview.indexOf("Experience"), `the preview didn't draw Skills above Experience: ${preview.join(", ")}`);
  await unmount();
});

test("a hidden section moves with its title grip and the arrow keys, and stays hidden", async () => {
  const { container, resume, unmount } = await renderFrame();
  const toggle = await hideSkills(container);
  await dragSkillsUpWithKeys(container);
  assertHiddenSkillsAboveExperience(container, resume, toggle);
  await unmount();
});

test("the Education, Experience and References cards show the design's entries, all collapsed", async () => {
  const { container, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  assert.deepEqual(
    [...editor.querySelectorAll("section h3")].map((heading) => textOf(heading)),
    [],
  );
  assert.deepEqual(
    [...editor.querySelectorAll('button[aria-label^="Expand "]')].map((button) => button.getAttribute("aria-label")),
    [
      "Expand University of the Philippines Diliman · B.S. Computer Science",
      "Expand Northwind Labs · Senior Frontend Engineer",
      "Expand Brightline Studio · Software Engineer",
      "Expand Kalye Digital · Junior Web Developer",
      "Expand Freelance · Web Developer",
      "Expand Maria Santos · Northwind Labs",
      "Expand David Chen · Brightline Studio",
    ],
  );
  const addButtons = [...editor.querySelectorAll("button")].map((button) => textOf(button)).filter((text) => text.startsWith("Add "));
  assert.deepEqual(addButtons, ["Add link", "Add education", "Add experience", "Add category", "Add reference"]);
  assert.deepEqual(
    [...editor.querySelectorAll('[role="radio"]')].map((radio) => [textOf(radio), radio.getAttribute("aria-checked")]),
    [
      ["Show entries", "true"],
      ['"Available upon request"', "false"],
    ],
  );
  await unmount();
});

test('picking "Available upon request" shows only that line in the preview and keeps the reference entries', async () => {
  const { container, resume, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  const preview = container.querySelector('section[aria-label="Preview"]');
  assert.ok(preview, "the frame has no Preview pane");
  const items = resume()?.references.items;
  assert.ok(items && items.length > 0, "the store has no reference entries");
  const onRequest = [...editor.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find(
    (radio) => textOf(radio) === '"Available upon request"',
  );
  assert.ok(onRequest, 'the References card has no "Available upon request" option');

  await act(async () => onRequest.click());
  await settle();

  assert.equal(resume()?.references.mode, "onRequest", "the picked mode wasn't stored");
  assert.ok(resume()?.references.items === items, "the reference entries changed");
  assert.equal(onRequest.getAttribute("aria-checked"), "true", "the option didn't show as picked");
  const sections = [...preview.querySelectorAll("section")].filter((section) => textOf(section.querySelector("h2")) === "References");
  assert.ok(sections.length > 0, "the preview has no References section");
  for (const section of sections) {
    assert.deepEqual(
      [...section.querySelectorAll("p")].map((line) => textOf(line)),
      ["References available upon request."],
    );
  }
  await unmount();
});

test('switching back from "Available upon request" to "Show entries" shows the same reference entries, in the editor and the preview', async () => {
  const { container, resume, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  const preview = container.querySelector('section[aria-label="Preview"]');
  assert.ok(preview, "the frame has no Preview pane");
  const radios = [...editor.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
  const full = radios.find((radio) => textOf(radio) === "Show entries");
  assert.ok(full, 'the References card has no "Show entries" option');
  const onRequest = radios.find((radio) => textOf(radio) === '"Available upon request"');
  assert.ok(onRequest, 'the References card has no "Available upon request" option');
  const items = resume()?.references.items;
  assert.ok(items && items.length > 0, "the store has no reference entries");
  const editorEntries = () =>
    [...editor.querySelectorAll('button[aria-label^="Expand "]')].map((button) => button.getAttribute("aria-label"));
  const previewReferences = () =>
    [...preview.querySelectorAll("section")]
      .filter((section) => textOf(section.querySelector("h2")) === "References")
      .map((section) => textOf(section));
  const entriesBefore = editorEntries();
  const previewBefore = previewReferences();
  assert.ok(previewBefore.length > 0, "the preview has no References section");

  await act(async () => onRequest.click());
  await settle();
  assert.equal(resume()?.references.mode, "onRequest", "the picked mode wasn't stored");
  await act(async () => full.click());
  await settle();

  assert.equal(resume()?.references.mode, "full", "switching back wasn't stored");
  assert.ok(resume()?.references.items === items, "the reference entries changed");
  assert.equal(full.getAttribute("aria-checked"), "true", '"Show entries" did not show as picked');
  assert.deepEqual(editorEntries(), entriesBefore);
  assert.deepEqual(previewReferences(), previewBefore);
  await unmount();
});

// The Editor pane's References card.
const referencesCard = (container: HTMLElement) => {
  const card = [...container.querySelectorAll('section[aria-label="Editor"] section')].find(
    (section) => textOf(section.querySelector("h2")) === "References",
  );
  assert.ok(card, "the Editor pane has no References card");
  return card;
};

// The References card's input tied to the label with this exact text.
const referenceInput = (container: HTMLElement, name: string) => {
  const label = [...referencesCard(container).querySelectorAll("label")].find((candidate) => textOf(candidate) === name);
  assert.ok(label, `the References card has no "${name}" label`);
  const input = label.control;
  assert.ok(input instanceof window.HTMLInputElement, `the "${name}" label isn't tied to an input`);
  return input;
};

// The References card's button named `name`, by its aria-label or its text.
const referencesButton = (container: HTMLElement, name: string) => {
  const button = [...referencesCard(container).querySelectorAll<HTMLButtonElement>("button")].find(
    (candidate) => (candidate.getAttribute("aria-label") ?? textOf(candidate)) === name,
  );
  assert.ok(button, `the References card has no "${name}" button`);
  return button;
};

const referenceLabels = ["Name", "Title", "Company", "Email", "Phone"];

test('clicking "Add reference" adds an empty reference to the store and opens its form, with focus in Name', async () => {
  const { container, resume, unmount } = await renderFrame();
  const before = resume()?.references.items ?? [];

  await act(async () => referencesButton(container, "Add reference").click());
  await settle();

  const items = resume()?.references.items ?? [];
  assert.equal(items.length, before.length + 1, "no reference was added to the store");
  const added = items.at(-1);
  assert.ok(added && !before.some((item) => item.id === added.id), "the added reference has no new id");
  assert.deepEqual({ ...added, id: "" }, { id: "", name: "", title: "", company: "", email: "", phone: "" });
  assert.deepEqual(
    [...referencesCard(container).querySelectorAll("h3")].map((heading) => textOf(heading)),
    ["Untitled entry"],
  );
  assert.equal(referencesButton(container, "Collapse untitled entry").getAttribute("aria-expanded"), "true");
  assert.deepEqual(
    referenceLabels.map((label) => referenceInput(container, label).value),
    ["", "", "", "", ""],
  );
  assert.ok(document.activeElement === referenceInput(container, "Name"), "focus isn't in the new reference's Name field");
  await unmount();
});

test("editing an open reference's fields changes that reference in the store and the preview", async () => {
  const { container, resume, unmount } = await renderFrame();
  const first = resume()?.references.items[0];
  assert.ok(first, "the store has no reference entries");
  const { id } = first;
  await act(async () => referencesButton(container, "Expand Maria Santos · Northwind Labs").click());
  await settle();
  assert.deepEqual(
    referenceLabels.map((label) => referenceInput(container, label).value),
    [first.name, first.title, first.company, first.email, first.phone],
  );

  const edits = { name: "Grace Hopper", title: "Rear Admiral", company: "US Navy", email: "grace@example.com", phone: "+1 555 0199" };
  await typeInto(referenceInput(container, "Name"), edits.name);
  await typeInto(referenceInput(container, "Title"), edits.title);
  await typeInto(referenceInput(container, "Company"), edits.company);
  await typeInto(referenceInput(container, "Email"), edits.email);
  await typeInto(referenceInput(container, "Phone"), edits.phone);
  await settle();

  assert.deepEqual(resume()?.references.items[0], { id, ...edits });
  assert.equal(referenceInput(container, "Name").value, "Grace Hopper");
  const preview = previewText(container);
  for (const value of Object.values(edits)) {
    assert.ok(preview.includes(value), `the preview doesn't show "${value}"`);
  }
  assert.ok(!preview.includes("Maria Santos"), "the preview still shows the old name");
  await unmount();
});

test('removing the open reference drops it from the store and the list, and moves focus to "Add reference"', async () => {
  const { container, resume, unmount } = await renderFrame();
  const before = resume()?.references.items ?? [];
  assert.ok(before.length > 1, "the store has too few reference entries");
  await act(async () => referencesButton(container, "Expand Maria Santos · Northwind Labs").click());
  await settle();

  await act(async () => referencesButton(container, "Remove Maria Santos · Northwind Labs").click());
  await settle();

  assert.deepEqual(resume()?.references.items, before.slice(1));
  assert.deepEqual(
    [...referencesCard(container).querySelectorAll('button[aria-label^="Expand "]')].map((button) => button.getAttribute("aria-label")),
    ["Expand David Chen · Brightline Studio"],
  );
  assert.equal(referencesCard(container).querySelectorAll("h3").length, 0, "a reference form is still open");
  assert.ok(document.activeElement === referencesButton(container, "Add reference"), 'focus isn\'t on "Add reference"');
  assert.ok(!previewText(container).includes("Maria Santos"), "the preview still shows the removed reference");
  await unmount();
});

test("removing the only reference leaves an empty list and moves focus to \"Add reference\"", async () => {
  const { container, resume, unmount } = await renderFrame();
  for (const name of ["Maria Santos · Northwind Labs", "David Chen · Brightline Studio"]) {
    await act(async () => referencesButton(container, `Expand ${name}`).click());
    await settle();
    await act(async () => referencesButton(container, `Remove ${name}`).click());
    await settle();
  }

  assert.deepEqual(resume()?.references.items, []);
  assert.equal(referencesCard(container).querySelectorAll('button[aria-label^="Expand "]').length, 0, "a reference row is still drawn");
  assert.equal(referencesCard(container).querySelectorAll("h3").length, 0, "a reference form is still open");
  assert.ok(document.activeElement === referencesButton(container, "Add reference"), 'focus isn\'t on "Add reference"');
  await unmount();
});

test('clicking "Add reference" while a reference is open collapses it, opens the new one and focuses its Name', async () => {
  const { container, resume, unmount } = await renderFrame();
  const before = resume()?.references.items ?? [];
  await act(async () => referencesButton(container, "Expand Maria Santos · Northwind Labs").click());
  await settle();

  await act(async () => referencesButton(container, "Add reference").click());
  await settle();

  assert.equal(resume()?.references.items.length, before.length + 1, "no reference was added to the store");
  assert.deepEqual(
    [...referencesCard(container).querySelectorAll("h3")].map((heading) => textOf(heading)),
    ["Untitled entry"],
  );
  assert.ok(referencesButton(container, "Expand Maria Santos · Northwind Labs"), "the first reference didn't collapse");
  assert.ok(document.activeElement === referenceInput(container, "Name"), "focus isn't in the new reference's Name field");
  assert.equal(referenceInput(container, "Name").value, "", "focus is in the old reference's form");
  await unmount();
});

test('switching to "Available upon request" with a reference open and back reopens its form without moving focus', async () => {
  const { container, unmount } = await renderFrame();
  const radio = (name: string) => {
    const found = [...referencesCard(container).querySelectorAll<HTMLButtonElement>('[role="radio"]')].find(
      (candidate) => textOf(candidate) === name,
    );
    assert.ok(found, `the References card has no "${name}" option`);
    return found;
  };
  await act(async () => referencesButton(container, "Expand Maria Santos · Northwind Labs").click());
  await settle();
  assert.equal(referenceInput(container, "Name").value, "Maria Santos");

  await act(async () => radio('"Available upon request"').click());
  await settle();
  assert.equal(referencesCard(container).querySelectorAll("h3").length, 0, "the reference form is still shown");
  const full = radio("Show entries");
  full.focus();
  await act(async () => full.click());
  await settle();

  assert.equal(referenceInput(container, "Name").value, "Maria Santos", "the open reference's form didn't reopen");
  assert.ok(document.activeElement === full, 'switching back moved focus off "Show entries"');
  await unmount();
});

// The References card's rows, by the name their chevron gives them.
const referenceRowNames = (container: HTMLElement) =>
  [...referencesCard(container).querySelectorAll('button[aria-label^="Expand "], button[aria-label^="Collapse "]')].map((button) =>
    button.getAttribute("aria-label")?.replace(/^(Expand|Collapse) /, ""),
  );

type ReferenceOrderItem = { id: string; name: string; company: string };

// Checks the store, the References rows, the preview ("Show entries") and the autosave all hold `order`.
const assertReferenceOrder = async (
  container: HTMLElement,
  resume: () => { references: { items: ReferenceOrderItem[] } } | null | undefined,
  order: ReferenceOrderItem[],
  move: string,
) => {
  assert.deepEqual(resume()?.references.items, order, `the store didn't take the ${move}`);
  assert.deepEqual(
    referenceRowNames(container),
    order.map((item) => `${item.name} · ${item.company}`),
    `the References rows didn't follow the ${move}`,
  );
  const preview = container.querySelector('section[aria-label="Preview"]');
  assert.ok(preview, "the frame has no Preview pane");
  const sections = [...preview.querySelectorAll("section")].filter((section) => textOf(section.querySelector("h2")) === "References");
  assert.ok(sections.length > 0, "the preview has no References section");
  for (const section of sections) {
    const positions = order.map((item) => textOf(section).indexOf(item.name));
    assert.ok(
      positions.every((position, index) => position !== -1 && (index === 0 || positions[index - 1] < position)),
      `the preview didn't follow the ${move}`,
    );
  }
  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { references: { items: { id: string }[] } } | null;
  assert.ok(saved, "nothing was saved");
  assert.deepEqual(
    saved.references.items.map((item) => item.id),
    order.map((item) => item.id),
    `the ${move} wasn't autosaved`,
  );
};

// Gives each reference row a box, stacked 40px apart, as jsdom lays nothing out; returns the named row's drag handle.
const stackReferenceRows = (container: HTMLElement, name: string) => {
  const rows = [...referencesCard(container).querySelectorAll('button[aria-label^="Drag "]')].map((handle) => handle.closest("li"));
  assert.ok(rows.length > 1, "the reference rows have no drag handles");
  rows.forEach((row, index) => {
    assert.ok(row, "a drag handle is outside a row");
    row.getBoundingClientRect = () => new window.DOMRect(0, index * 40, 200, 40);
  });
  return referencesButton(container, `Drag ${name}`);
};

test("dragging a reference's handle onto the next reference swaps them in the store, the Editor, the preview and the autosave", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [first, second, ...rest] = resume()?.references.items ?? [];
  assert.ok(first && second, "the resume has fewer than two references");
  const handle = stackReferenceRows(container, `${first.name} · ${first.company}`);

  await act(async () => {
    handle.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, button: 0, clientX: 100, clientY: 20 }));
  });
  await act(async () => {
    document.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 100, clientY: 40 }));
    document.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 100, clientY: 60 }));
  });
  await act(async () => {
    document.dispatchEvent(new window.MouseEvent("mouseup", { bubbles: true, button: 0, clientX: 100, clientY: 60 }));
  });
  await settle();

  await assertReferenceOrder(container, resume, [second, first, ...rest], "drag");
  await unmount();
});

test("picking up a reference's handle with Space and moving it down with the arrow keys swaps the references everywhere", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [first, second, ...rest] = resume()?.references.items ?? [];
  assert.ok(first && second, "the resume has fewer than two references");
  const handle = stackReferenceRows(container, `${first.name} · ${first.company}`);
  handle.focus();
  const press = (code: string) =>
    act(async () => {
      handle.dispatchEvent(new window.KeyboardEvent("keydown", { bubbles: true, cancelable: true, code, key: code === "Space" ? " " : code }));
    });

  await press("Space");
  // dnd-kit listens for the arrow keys from a timeout set at pickup (1ms on the mocked clock).
  await wait(1);
  await press("ArrowDown");
  await press("Space");
  await settle();

  // The header links have a live region of their own, so the drop is looked for in every one.
  const announced = [...document.querySelectorAll('[id^="DndLiveRegion"][aria-live]')].map((region) => region.textContent);
  assert.ok(
    announced.includes(`Dropped reference 1 at position 2 of ${rest.length + 2}.`),
    `the drop wasn't announced as a reference: ${announced.join(" | ")}`,
  );
  await assertReferenceOrder(container, resume, [second, first, ...rest], "keyboard move");
  await unmount();
});

test("a reference row's down button and the open form's up button move that reference everywhere", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [first, second, ...rest] = resume()?.references.items ?? [];
  assert.ok(first && second, "the resume has fewer than two references");
  const name = `${first.name} · ${first.company}`;

  await act(async () => referencesButton(container, `Move ${name} down`).click());
  await settle();
  await assertReferenceOrder(container, resume, [second, first, ...rest], "move down");

  await act(async () => referencesButton(container, `Expand ${name}`).click());
  await settle();
  await act(async () => referencesButton(container, `Move ${name} up`).click());
  await settle();
  await assertReferenceOrder(container, resume, [first, second, ...rest], "move up");
  await unmount();
});

test("the open reference form's up button is disabled on the first reference and its down button on the last", async () => {
  const { container, resume, unmount } = await renderFrame();
  const items = resume()?.references.items ?? [];
  const [first] = items;
  const last = items.at(-1);
  assert.ok(first && last && first !== last, "the resume has fewer than two references");
  const nameOf = (item: typeof first) => `${item.name} · ${item.company}`;

  await act(async () => referencesButton(container, `Expand ${nameOf(first)}`).click());
  await settle();
  assert.ok(referencesButton(container, `Move ${nameOf(first)} up`).disabled, "the first open reference can move up");
  assert.ok(!referencesButton(container, `Move ${nameOf(first)} down`).disabled, "the first open reference can't move down");

  await act(async () => referencesButton(container, `Expand ${nameOf(last)}`).click());
  await settle();
  assert.ok(referencesButton(container, `Move ${nameOf(last)} down`).disabled, "the last open reference can move down");
  assert.ok(!referencesButton(container, `Move ${nameOf(last)} up`).disabled, "the last open reference can't move up");
  await unmount();
});

test("dragging the open reference's title grip onto the next reference swaps them and keeps its form open", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [first, second, ...rest] = resume()?.references.items ?? [];
  assert.ok(first && second, "the resume has fewer than two references");
  const name = `${first.name} · ${first.company}`;
  await act(async () => referencesButton(container, `Expand ${name}`).click());
  await settle();
  const handle = stackReferenceRows(container, name);

  await act(async () => {
    handle.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, button: 0, clientX: 100, clientY: 20 }));
  });
  await act(async () => {
    document.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 100, clientY: 40 }));
    document.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 100, clientY: 60 }));
  });
  await act(async () => {
    document.dispatchEvent(new window.MouseEvent("mouseup", { bubbles: true, button: 0, clientX: 100, clientY: 60 }));
  });
  await settle();

  await assertReferenceOrder(container, resume, [second, first, ...rest], "drag of the open reference");
  assert.ok(referencesButton(container, `Collapse ${name}`), "the dragged reference's form closed");
  await unmount();
});

test("moving a reference with its button is announced in a live region", async () => {
  const { container, resume, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  const [first, second] = resume()?.references.items ?? [];
  assert.ok(first && second, "the resume has fewer than two references");
  const count = resume()?.references.items.length ?? 0;

  await act(async () => referencesButton(container, `Move ${first.name} · ${first.company} down`).click());
  await settle();

  const statuses = [...editor.querySelectorAll('[role="status"]')].map((region) => region.textContent);
  assert.ok(statuses.includes(`Moved reference 1 to position 2 of ${count}.`), `no status in the Editor pane announces the move: ${statuses.join(" | ")}`);
  await unmount();
});

test('a reordering is kept through "Available upon request" and back to "Show entries"', async () => {
  const { container, resume, unmount } = await renderFrame();
  const [first, second, ...rest] = resume()?.references.items ?? [];
  assert.ok(first && second, "the resume has fewer than two references");
  const order = [second, first, ...rest];
  await act(async () => referencesButton(container, `Move ${first.name} · ${first.company} down`).click());
  await settle();

  await act(async () => referencesButton(container, '"Available upon request"').click());
  await settle();
  assert.equal(resume()?.references.mode, "onRequest", "the picked mode wasn't stored");
  // The rows, and so the reordering, are only offered in "Show entries".
  assert.deepEqual(referenceRowNames(container), [], 'the reference rows show in "Available upon request"');
  assert.deepEqual(resume()?.references.items, order, 'the order changed in "Available upon request"');

  await act(async () => referencesButton(container, "Show entries").click());
  await settle();
  assert.equal(resume()?.references.mode, "full", "switching back wasn't stored");
  await assertReferenceOrder(container, resume, order, "move down");
  await unmount();
});

// `card` drawn as the section list draws the middle section at `index` of four: in a sortable list of sections,
// so its title grip is a drag button, with up disabled on the first and down on the last.
const inSectionList = (card: ReactElement, index: number) => {
  const SortableList = modules["builder-sortable-list"].SortableList as FunctionComponent<Record<string, unknown>>;
  const SectionTitleRowSortable = modules["editor-section-card"].SectionTitleRowSortable as Context<object | undefined>;
  return createElement(SortableList, {
    ids: ["section"],
    itemName: "section",
    onMove: () => {},
    renderItem: (_id: string, _index: number, { handleProps, setHandleNode }: SortableRowBinding) =>
      createElement(
        SectionTitleRowSortable.Provider,
        { value: { handleProps, setHandleNode, moveUpDisabled: index === 0, moveDownDisabled: index === 3 } },
        card,
      ),
  });
};

// The markup of the card drawn alone in `container`, leaving out the sortable list around it.
const aloneCard = (container: HTMLElement) => {
  const card = container.querySelector("section");
  assert.ok(card, "nothing was drawn alone");
  return card.outerHTML;
};

test("the Editor pane's Summary card has the same markup as the Summary card drawn alone with the stored summary", async () => {
  const SummaryEditorCard = modules["editor-summary-card"].SummaryEditorCard as FunctionComponent<{
    summary: ResumeState["resume"]["summary"];
    onToggleVisible: () => void;
    onMoveSection: () => void;
    onSummaryChange: () => void;
  }>;
  // useId hands each root its own ids, so the ids and the attributes pointing at them are left out.
  const withoutIds = (html: string) => html.replace(/ (id|for|aria-labelledby|aria-describedby|aria-controls)="[^"]*"/g, "");
  const { container, unmount, resume } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  const wired = [...(editor?.querySelectorAll("section") ?? [])].find((card) => textOf(card.querySelector("h2")) === "Summary");
  assert.ok(wired, "the Editor pane has no Summary card");
  const summary = resume()?.summary;
  assert.ok(summary, "the store has no summary");
  const noop = () => {};
  const alone = await render(
    inSectionList(createElement(SummaryEditorCard, { summary, onToggleVisible: noop, onMoveSection: noop, onSummaryChange: noop }), 0),
  );
  assert.equal(withoutIds(wired.outerHTML), withoutIds(aloneCard(alone.container)));
  await alone.unmount();
  await unmount();
});

// The Editor pane's card titled `title`.
const editorCard = (container: HTMLElement, title: string) => {
  const card = [...container.querySelectorAll('section[aria-label="Editor"] section')].find(
    (section) => textOf(section.querySelector("h2")) === title,
  );
  assert.ok(card, `the Editor pane has no ${title} card`);
  return card;
};

// The button named `name`, by its aria-label or its text, in the Editor pane's card titled `title`.
const cardButton = (container: HTMLElement, title: string, name: string) => {
  const button = [...editorCard(container, title).querySelectorAll<HTMLButtonElement>("button")].find(
    (candidate) => (candidate.getAttribute("aria-label") ?? textOf(candidate)) === name,
  );
  assert.ok(button, `the ${title} card has no "${name}" button`);
  return button;
};

// The input tied to the label with this exact text in the card titled `title`; the Header card has a Location too.
const cardInput = (container: HTMLElement, title: string, name: string) => {
  const label = [...editorCard(container, title).querySelectorAll("label")].find((candidate) => textOf(candidate) === name);
  assert.ok(label, `the ${title} card has no "${name}" label`);
  const input = label.control;
  assert.ok(input instanceof window.HTMLInputElement, `the "${name}" label isn't tied to an input`);
  return input;
};

const educationCard = (container: HTMLElement) => editorCard(container, "Education");
const educationButton = (container: HTMLElement, name: string) => cardButton(container, "Education", name);
const educationInput = (container: HTMLElement, name: string) => cardInput(container, "Education", name);

test("the Editor pane's Education card has the same markup as the Education card drawn alone with the stored entries, collapsed and expanded", async () => {
  type EducationItem = ResumeState["resume"]["education"]["items"][number];
  const EducationEditorCard = modules["editor-education-card"].EducationEditorCard as FunctionComponent<Record<string, unknown>>;
  const EducationEntryForm = modules["editor-education-form"].EducationEntryForm as FunctionComponent<Record<string, unknown>>;
  const SortableList = modules["builder-sortable-list"].SortableList as FunctionComponent<Record<string, unknown>>;
  // useId hands each root its own ids, so the ids and the attributes pointing at them are left out.
  const withoutIds = (html: string) => html.replace(/ (id|for|aria-labelledby|aria-describedby|aria-controls)="[^"]*"/g, "");
  const noop = () => {};
  const { container, unmount, resume } = await renderFrame();
  const education = resume()?.education;
  assert.ok(education, "the store has no education");
  const drawAlone = (expanded?: EducationItem) =>
    render(
      inSectionList(createElement(EducationEditorCard, {
        visible: education.visible,
        rows: educationRows(education.items),
        expandedId: expanded?.id,
        expandedSlot:
          expanded && createElement(EducationEntryForm, {
            item: expanded,
            onFieldChange: noop,
            onCollapse: noop,
            onRemove: noop,
            onMove: noop,
            // As the wired form's ends are disabled.
            moveUpDisabled: expanded === education.items[0],
            moveDownDisabled: expanded === education.items.at(-1),
          }),
        // Sortable as the wired card is, so its rows have the same drag buttons.
        sortable: { List: (props: object) => createElement(SortableList, { ...props, itemName: "education entry" }), onMove: noop },
        onToggleVisible: noop,
        onMoveSection: noop,
        onExpand: noop,
        onMove: noop,
        onAdd: noop,
      }), 1),
    );

  const collapsed = await drawAlone();
  assert.ok(
    withoutIds(educationCard(container).outerHTML) === withoutIds(aloneCard(collapsed.container)),
    "the collapsed Education card differs from the card drawn alone",
  );
  await collapsed.unmount();

  const [diliman] = education.items;
  assert.ok(diliman, "the store has no education entries");
  await act(async () => educationButton(container, "Expand University of the Philippines Diliman · B.S. Computer Science").click());
  await settle();
  const expanded = await drawAlone(diliman);
  assert.ok(
    withoutIds(educationCard(container).outerHTML) === withoutIds(aloneCard(expanded.container)),
    "the expanded Education card differs from the card drawn alone with its form",
  );
  await expanded.unmount();
  await unmount();
});

test("the Editor pane's References card and open reference form have the same markup as the ones drawn alone", async () => {
  const ReferencesEditorCard = modules["editor-references-card"].ReferencesEditorCard as FunctionComponent<
    ReferencesSectionData & ReferencesEditorEvents & { expandedSlot?: ReactNode; sortable?: SortableItems }
  >;
  const SortableList = modules["builder-sortable-list"].SortableList as FunctionComponent<SortableListProps & { itemName?: string }>;
  const ReferenceEntryForm = modules["editor-reference-form"].ReferenceEntryForm as FunctionComponent<ReferenceEntryProps>;
  // useId hands each root its own ids, so the ids and the attributes pointing at them are left out.
  const withoutIds = (html: string) => html.replace(/ (id|for|aria-labelledby|aria-describedby|aria-controls)="[^"]*"/g, "");
  const { container, unmount, resume } = await renderFrame();
  const references = resume()?.references;
  assert.ok(references && references.items.length > 0, "the store has no reference entries");
  const noop = () => {};
  const events = { onToggleVisible: noop, onModeChange: noop, onExpand: noop, onMove: noop, onAdd: noop };
  // The card alone gets the same sortable list, so the binding is the only thing the wired card adds to the rows.
  const sortable: SortableItems = {
    List: (props) => createElement(SortableList, { ...props, itemName: "reference" }),
    onMove: noop,
  };
  const cardProps = { visible: references.visible, mode: references.mode, rows: referenceRows(references.items), sortable, ...events };
  // Compared with ok, not equal: a failed equal prints both whole cards.
  const sameMarkup = (wired: Element, alone: HTMLElement) => withoutIds(wired.outerHTML) === withoutIds(alone.innerHTML);

  const collapsed = await render(createElement(ReferencesEditorCard, cardProps));
  assert.ok(sameMarkup(referencesCard(container), collapsed.container), "the collapsed References card's markup differs");
  await collapsed.unmount();

  await act(async () => referencesButton(container, "Expand Maria Santos · Northwind Labs").click());
  await settle();
  const item = references.items[0];
  assert.ok(item, "the store has no first reference");
  // The open form is the first reference's, so its up button is disabled, as the wired form's is.
  const form = createElement(ReferenceEntryForm, {
    item,
    onFieldChange: noop,
    onCollapse: noop,
    onRemove: noop,
    onMove: noop,
    moveUpDisabled: true,
    moveDownDisabled: references.items.length === 1,
  });
  const expanded = await render(createElement(ReferencesEditorCard, { ...cardProps, expandedId: item.id, expandedSlot: form }));
  assert.ok(sameMarkup(referencesCard(container), expanded.container), "the References card's markup with an open form differs");
  await expanded.unmount();
  await unmount();
});

test("an Education row's chevron opens its form with focus in School, and collapsing it focuses the row's chevron", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [diliman] = resume()?.education.items ?? [];
  assert.ok(diliman, "the store has no education entries");
  assert.equal(educationCard(container).querySelectorAll("input").length, 0, "an education entry starts open");

  await act(async () => educationButton(container, "Expand University of the Philippines Diliman · B.S. Computer Science").click());
  await settle();
  assert.deepEqual(
    [...educationCard(container).querySelectorAll("h3")].map((heading) => textOf(heading)),
    ["University of the Philippines Diliman"],
  );
  assert.equal(educationInput(container, "School").value, diliman.school);
  assert.equal(educationInput(container, "Location").value, diliman.location);
  assert.ok(document.activeElement === educationInput(container, "School"), "focus isn't in the School field");

  await act(async () => educationButton(container, "Collapse University of the Philippines Diliman · B.S. Computer Science").click());
  await settle();
  assert.equal(educationCard(container).querySelectorAll("input").length, 0, "the education form is still open");
  const chevron = educationButton(container, "Expand University of the Philippines Diliman · B.S. Computer Science");
  assert.ok(document.activeElement === chevron, "focus isn't on the row's chevron");
  await unmount();
});

test('clicking "Add education" adds an empty entry to the store and opens its form, with focus in School, leaving the preview as it was', async () => {
  const { container, resume, unmount } = await renderFrame();
  const before = resume()?.education.items ?? [];
  assert.ok(before.length === 1, "the store doesn't start with one education entry");
  assert.ok(textOf(educationCard(container)).includes("1 entry"), 'the card doesn\'t count "1 entry"');
  await act(async () => educationButton(container, "Expand University of the Philippines Diliman · B.S. Computer Science").click());
  await settle();
  const preview = previewText(container);

  await act(async () => educationButton(container, "Add education").click());
  await settle();

  const items = resume()?.education.items ?? [];
  assert.equal(items.length, before.length + 1, "no education entry was added to the store");
  const added = items.at(-1);
  assert.ok(added && !before.some((item) => item.id === added.id), "the added entry has no new id");
  assert.deepEqual({ ...added, id: "" }, { id: "", school: "", degree: "", location: "", dates: "" });
  assert.deepEqual(
    [...educationCard(container).querySelectorAll("h3")].map((heading) => textOf(heading)),
    ["Untitled entry"],
  );
  assert.equal(educationButton(container, "Collapse untitled entry").getAttribute("aria-expanded"), "true");
  assert.equal(
    educationButton(container, "Expand University of the Philippines Diliman · B.S. Computer Science").getAttribute("aria-expanded"),
    "false",
  );
  assert.deepEqual(
    ["School", "Degree", "Location", "Dates"].map((label) => educationInput(container, label).value),
    ["", "", "", ""],
  );
  assert.ok(document.activeElement === educationInput(container, "School"), "focus isn't in the new entry's School field");
  assert.ok(textOf(educationCard(container)).includes("2 entries"), 'the card doesn\'t count "2 entries"');
  assert.equal(previewText(container), preview, "the blank entry changed the preview");
  await unmount();
});

test("editing an open education entry's fields changes that entry in the store, the preview and its collapsed row", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [diliman, ...others] = resume()?.education.items ?? [];
  assert.ok(diliman, "the store has no education entries");
  await act(async () => educationButton(container, "Expand University of the Philippines Diliman · B.S. Computer Science").click());
  await settle();

  const edits = { school: "Ateneo de Manila University", degree: "B.S. Mathematics", location: "Loyola Heights", dates: "Jun 2012 – Apr 2016" };
  await typeInto(educationInput(container, "School"), edits.school);
  await typeInto(educationInput(container, "Degree"), edits.degree);
  await typeInto(educationInput(container, "Location"), edits.location);
  await typeInto(educationInput(container, "Dates"), edits.dates);
  await settle();

  assert.deepEqual(resume()?.education.items, [{ ...diliman, ...edits }, ...others]);
  assert.equal(educationInput(container, "School").value, edits.school);
  const preview = previewText(container);
  for (const value of Object.values(edits)) {
    assert.ok(preview.includes(value), `the preview doesn't show "${value}"`);
  }
  assert.ok(!preview.includes(diliman.school), "the preview still shows the old school");

  await act(async () => educationButton(container, "Collapse Ateneo de Manila University · B.S. Mathematics").click());
  await settle();
  const chevron = educationButton(container, "Expand Ateneo de Manila University · B.S. Mathematics");
  assert.ok(document.activeElement === chevron, "focus isn't on the edited row's chevron");
  const card = textOf(educationCard(container));
  assert.ok(card.includes(edits.school), "the collapsed row doesn't show the new school");
  assert.ok(card.includes(edits.dates), "the collapsed row doesn't show the new dates");
  assert.ok(!card.includes(diliman.school), "the collapsed row still shows the old school");
  await unmount();
});

test('removing an open education entry drops it from the store, the list and the preview, and moves focus to "Add education"', async () => {
  const { container, resume, unmount } = await renderFrame();
  const [diliman] = resume()?.education.items ?? [];
  assert.ok(diliman, "the store has no education entries");
  const previewHeadings = () =>
    [...(container.querySelector('section[aria-label="Preview"]')?.querySelectorAll("h2") ?? [])].map((heading) => textOf(heading));
  const rowNames = () =>
    [...educationCard(container).querySelectorAll('button[aria-label^="Expand "]')].map((button) => button.getAttribute("aria-label"));
  await act(async () => educationButton(container, "Add education").click());
  await settle();
  await typeInto(educationInput(container, "School"), "Ateneo de Manila University");
  await act(async () => educationButton(container, "Expand University of the Philippines Diliman · B.S. Computer Science").click());
  await settle();
  const [, ateneo] = resume()?.education.items ?? [];
  assert.ok(ateneo, "the second education entry wasn't added");

  await act(async () => educationButton(container, "Remove University of the Philippines Diliman · B.S. Computer Science").click());
  await settle();

  assert.deepEqual(resume()?.education.items, [ateneo]);
  assert.deepEqual(rowNames(), ["Expand Ateneo de Manila University"]);
  assert.equal(educationCard(container).querySelectorAll("h3").length, 0, "an education form is still open");
  assert.ok(textOf(educationCard(container)).includes("1 entry"), 'the card doesn\'t count "1 entry"');
  assert.ok(document.activeElement === educationButton(container, "Add education"), 'focus isn\'t on "Add education"');
  assert.ok(!previewText(container).includes(diliman.school), "the preview still shows the removed school");
  assert.ok(previewText(container).includes(ateneo.school), "the preview doesn't show the kept school");

  await act(async () => educationButton(container, "Expand Ateneo de Manila University").click());
  await settle();
  await act(async () => educationButton(container, "Remove Ateneo de Manila University").click());
  await settle();

  assert.deepEqual(resume()?.education.items, []);
  assert.deepEqual(rowNames(), []);
  assert.ok(textOf(educationCard(container)).includes("0 entries"), 'the card doesn\'t count "0 entries"');
  assert.ok(document.activeElement === educationButton(container, "Add education"), 'focus isn\'t on "Add education"');
  assert.ok(!previewHeadings().some((heading) => /education/i.test(heading)), "the preview still has an Education section");
  await unmount();
});

// Renders the frame with a second education entry, at Ateneo de Manila University, after the design's one, and every entry collapsed.
const renderWithTwoSchools = async () => {
  const frame = await renderFrame();
  await act(async () => educationButton(frame.container, "Add education").click());
  await settle();
  await typeInto(educationInput(frame.container, "School"), "Ateneo de Manila University");
  await act(async () => educationButton(frame.container, "Collapse Ateneo de Manila University").click());
  await settle();
  const [diliman, ateneo] = frame.resume()?.education.items ?? [];
  assert.ok(diliman && ateneo, "the second education entry wasn't added");
  return { ...frame, diliman, ateneo };
};

// Whether the preview shows `before`'s school above `after`'s.
const previewShowsAbove = (container: HTMLElement, before: { school: string }, after: { school: string }) => {
  const text = previewText(container);
  return text.includes(before.school) && text.includes(after.school) && text.indexOf(before.school) < text.indexOf(after.school);
};

const DILIMAN_ROW = "University of the Philippines Diliman · B.S. Computer Science";

test("moving an education entry with its row's buttons reorders it in the store, the preview and the autosaved resume", async () => {
  const { container, resume, diliman, ateneo, unmount } = await renderWithTwoSchools();
  assert.ok(previewShowsAbove(container, diliman, ateneo), "the preview doesn't start in order");
  assert.ok(educationButton(container, `Move ${DILIMAN_ROW} up`).disabled, "the first entry can move up");
  assert.ok(educationButton(container, "Move Ateneo de Manila University down").disabled, "the last entry can move down");

  await act(async () => educationButton(container, "Move Ateneo de Manila University up").click());
  await settle();

  assert.deepEqual(resume()?.education.items, [ateneo, diliman], "the store didn't move the entry up");
  assert.ok(previewShowsAbove(container, ateneo, diliman), "the preview didn't move the entry up");
  assert.ok(educationButton(container, "Move Ateneo de Manila University up").disabled, "the entry moved to the top can still move up");
  assert.ok(educationButton(container, `Move ${DILIMAN_ROW} down`).disabled, "the entry moved to the bottom can still move down");
  const statuses = [...container.querySelectorAll('section[aria-label="Editor"] [role="status"]')].map((region) => region.textContent);
  assert.ok(statuses.includes("Moved education entry 2 to position 1 of 2."), `no status announces the move: ${statuses.join(" | ")}`);
  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { education: { items: { id: string }[] } } | null;
  assert.deepEqual(saved?.education.items.map((item) => item.id), [ateneo.id, diliman.id], "the move wasn't autosaved");

  await act(async () => educationButton(container, "Move Ateneo de Manila University down").click());
  await settle();

  assert.deepEqual(resume()?.education.items, [diliman, ateneo], "the store didn't move the entry back down");
  assert.ok(previewShowsAbove(container, diliman, ateneo), "the preview didn't move the entry back down");
  await unmount();
});

test("moving the open education entry with its form's buttons reorders it and keeps its form open", async () => {
  const { container, resume, diliman, ateneo, unmount } = await renderWithTwoSchools();
  await act(async () => educationButton(container, "Expand Ateneo de Manila University").click());
  await settle();
  assert.ok(educationButton(container, "Move Ateneo de Manila University down").disabled, "the open last entry can move down");

  const up = educationButton(container, "Move Ateneo de Manila University up");
  up.focus();
  await act(async () => up.click());
  await settle();

  assert.deepEqual(resume()?.education.items, [ateneo, diliman], "the store didn't move the open entry up");
  assert.ok(previewShowsAbove(container, ateneo, diliman), "the preview didn't move the open entry up");
  assert.equal(educationInput(container, "School").value, ateneo.school, "the open form isn't the moved entry's");

  // At the top now: the form's up button is disabled and hands focus to its down button.
  assert.ok(up.disabled, "the open entry moved to the top can still move up");
  assert.ok(
    document.activeElement === educationButton(container, "Move Ateneo de Manila University down"),
    "focus didn't move to the open entry's move down button",
  );
  await unmount();
});

test("dragging an education entry's handle onto the next entry swaps them in the store, the preview and the autosaved resume", async () => {
  const { container, resume, diliman, ateneo, unmount } = await renderWithTwoSchools();
  // jsdom lays nothing out, so each entry row gets a box, stacked 44px apart.
  const handles = [...educationCard(container).querySelectorAll('button[aria-label^="Drag "]:not([aria-label="Drag Education"])')];
  assert.equal(handles.length, 2, "the entries don't each have a drag handle");
  handles.forEach((handle, index) => {
    const row = handle.closest("li");
    assert.ok(row, "a drag handle is outside a row");
    row.getBoundingClientRect = () => new window.DOMRect(0, index * 44, 200, 44);
  });
  const handle = educationButton(container, `Drag ${DILIMAN_ROW}`);

  await act(async () => {
    handle.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, button: 0, clientX: 100, clientY: 22 }));
  });
  await act(async () => {
    document.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 100, clientY: 44 }));
    document.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 100, clientY: 66 }));
  });
  await act(async () => {
    document.dispatchEvent(new window.MouseEvent("mouseup", { bubbles: true, button: 0, clientX: 100, clientY: 66 }));
  });
  await settle();

  assert.deepEqual(resume()?.education.items, [ateneo, diliman], "the store didn't swap the entries");
  assert.ok(previewShowsAbove(container, ateneo, diliman), "the preview didn't swap the entries");
  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { education: { items: { id: string }[] } } | null;
  assert.deepEqual(saved?.education.items.map((item) => item.id), [ateneo.id, diliman.id], "the drag wasn't autosaved");
  await unmount();
});

test("picking up an education entry's handle with Space and moving it down swaps the entries, announced as an education entry", async () => {
  const { container, resume, diliman, ateneo, unmount } = await renderWithTwoSchools();
  const handles = [...educationCard(container).querySelectorAll('button[aria-label^="Drag "]')];
  handles.forEach((handle, index) => {
    const row = handle.closest("li");
    assert.ok(row, "a drag handle is outside a row");
    row.getBoundingClientRect = () => new window.DOMRect(0, index * 44, 200, 44);
  });
  const handle = educationButton(container, `Drag ${DILIMAN_ROW}`);
  // node:test's mock timers skip a no-delay setTimeout (dnd-kit's keydown attach) while another timer is pending, so let the typing's autosave run first.
  await wait(AUTOSAVE_DELAY_MS);
  handle.focus();
  const press = (code: string) =>
    act(async () => {
      handle.dispatchEvent(new window.KeyboardEvent("keydown", { bubbles: true, cancelable: true, code, key: code === "Space" ? " " : code }));
    });

  await press("Space");
  // dnd-kit listens for the arrow keys from a timeout set at pickup (1ms on the mocked clock).
  await wait(1);
  await press("ArrowDown");
  await press("Space");
  await settle();

  assert.deepEqual(resume()?.education.items, [ateneo, diliman], "the store didn't swap the entries");
  assert.ok(previewShowsAbove(container, ateneo, diliman), "the preview didn't swap the entries");
  // The links' sortable list has a live region of its own.
  const announced = [...document.querySelectorAll('[id^="DndLiveRegion"][aria-live]')].map((region) => region.textContent);
  assert.ok(announced.includes("Dropped education entry 1 at position 2 of 2."), `the drop wasn't announced as an education entry: ${announced.join(" | ")}`);
  await unmount();
});

const experienceCard = (container: HTMLElement) => editorCard(container, "Experience");
const experienceButton = (container: HTMLElement, name: string) => cardButton(container, "Experience", name);
const experienceInput = (container: HTMLElement, name: string) => cardInput(container, "Experience", name);
// The open experience entry's bullet inputs, in order.
const bulletInputs = (container: HTMLElement) => [
  ...experienceCard(container).querySelectorAll<HTMLInputElement>('input[aria-label^="Bullet "]'),
];
// The preview's Experience section, so text the References section shares can't match.
const previewExperience = (container: HTMLElement) => {
  const section = [...container.querySelectorAll('section[aria-label="Preview"] section')].find(
    (candidate) => textOf(candidate.querySelector("h2")) === "Experience",
  );
  assert.ok(section, "the preview has no Experience section");
  return section;
};

// Whether a card in the Editor pane has the markup of the same card drawn alone in `alone`. useId hands
// each root its own ids, so the ids and the attributes pointing at them are left out. Compared with
// ok, not equal: a failed equal prints both whole cards.
const sameCardMarkup = (wired: Element, alone: HTMLElement) => {
  const withoutIds = (html: string) => html.replace(/ (id|for|aria-labelledby|aria-describedby|aria-controls)="[^"]*"/g, "");
  return withoutIds(wired.outerHTML) === withoutIds(aloneCard(alone));
};

test("the Editor pane's Experience card and open Northwind Labs form have the same markup as the design's dummy-data card and form", async () => {
  const ExperienceEditorCard = modules["editor-experience-card"].ExperienceEditorCard as FunctionComponent<
    EntrySectionData & SectionTitleRowEvents & EntryListEvents & { expandedId?: string; expandedSlot?: ReactNode }
  >;
  const ExperienceEntryForm = modules["editor-experience-form"].ExperienceEntryForm as FunctionComponent<ExperienceEntryProps>;
  const SortableList = modules["builder-sortable-list"].SortableList as FunctionComponent<Record<string, unknown>>;
  const noop = () => {};
  // Sortable as the wired card is, so its rows have the same drag buttons.
  const sortable = { List: (props: object) => createElement(SortableList, { ...props, itemName: "experience entry" }), onMove: noop };
  const events = { sortable, onToggleVisible: noop, onMoveSection: noop, onExpand: noop, onMove: noop, onAdd: noop };
  const { container, unmount } = await renderFrame();

  const collapsed = await render(inSectionList(createElement(ExperienceEditorCard, { ...experienceEditorFixture, ...events }), 2));
  assert.ok(sameCardMarkup(experienceCard(container), collapsed.container), "the collapsed Experience card differs from the design's");
  await collapsed.unmount();

  await act(async () => experienceButton(container, "Expand Northwind Labs · Senior Frontend Engineer").click());
  await settle();
  const item = experienceEntryFixtures.threeBullets;
  const form = createElement(ExperienceEntryForm, {
    item,
    onFieldChange: noop,
    onBulletChange: noop,
    onAddBullet: noop,
    onRemoveBullet: noop,
    onMoveBullet: noop,
    onCollapse: noop,
    onRemove: noop,
    onMove: noop,
    // The first entry, so its up button is disabled as in the wired form.
    moveUpDisabled: true,
    sortableBullets: { List: (props: object) => createElement(SortableList, { ...props, itemName: "bullet" }), onMove: noop },
  });
  const expanded = await render(
    inSectionList(createElement(ExperienceEditorCard, { ...experienceEditorFixture, ...events, expandedId: item.id, expandedSlot: form }), 2),
  );
  assert.ok(
    sameCardMarkup(experienceCard(container), expanded.container),
    "the Experience card with the Northwind Labs form open differs from the design's",
  );
  await expanded.unmount();
  await unmount();
});

test('clicking "Add experience" adds an entry with one empty bullet and opens its form, with focus in Company', async () => {
  const { container, resume, unmount } = await renderFrame();
  const before = resume()?.experience.items ?? [];
  assert.ok(before.length === 4, "the store doesn't start with four experience entries");
  assert.ok(textOf(experienceCard(container)).includes("4 entries"), 'the card doesn\'t count "4 entries"');
  const preview = previewText(container);

  await act(async () => experienceButton(container, "Add experience").click());
  await settle();

  const items = resume()?.experience.items ?? [];
  assert.equal(items.length, before.length + 1, "no experience entry was added to the store");
  const added = items.at(-1);
  assert.ok(added && !before.some((item) => item.id === added.id), "the added entry has no new id");
  assert.deepEqual(
    { ...added, id: "", bullets: added.bullets.map((bullet) => bullet.text) },
    { id: "", company: "", title: "", location: "", dates: "", bullets: [""] },
  );
  assert.deepEqual(
    [...experienceCard(container).querySelectorAll("h3")].map((heading) => textOf(heading)),
    ["Untitled entry"],
  );
  assert.equal(experienceButton(container, "Collapse untitled entry").getAttribute("aria-expanded"), "true");
  assert.deepEqual(
    ["Company", "Job title", "Location", "Dates"].map((label) => experienceInput(container, label).value),
    ["", "", "", ""],
  );
  assert.deepEqual(
    bulletInputs(container).map((input) => input.value),
    [""],
  );
  assert.ok(document.activeElement === experienceInput(container, "Company"), "focus isn't in the new entry's Company field");
  assert.ok(textOf(experienceCard(container)).includes("5 entries"), 'the card doesn\'t count "5 entries"');
  assert.equal(previewText(container), preview, "the blank entry changed the preview");
  await unmount();
});

test("editing an open experience entry's fields changes that entry in the store, the preview and its collapsed row", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [northwind, ...others] = resume()?.experience.items ?? [];
  assert.ok(northwind, "the store has no experience entries");
  await act(async () => experienceButton(container, "Expand Northwind Labs · Senior Frontend Engineer").click());
  await settle();

  const edits = { company: "Acme Corp", title: "Staff Engineer", location: "Cebu City", dates: "Jan 2023 – Present" };
  await typeInto(experienceInput(container, "Company"), edits.company);
  await typeInto(experienceInput(container, "Job title"), edits.title);
  await typeInto(experienceInput(container, "Location"), edits.location);
  await typeInto(experienceInput(container, "Dates"), edits.dates);
  await settle();

  assert.deepEqual(resume()?.experience.items, [{ ...northwind, ...edits }, ...others]);
  const preview = previewText(container);
  for (const value of Object.values(edits)) {
    assert.ok(preview.includes(value), `the preview doesn't show "${value}"`);
  }
  // The title, not the company: a reference in the preview works at Northwind Labs too.
  assert.ok(!preview.includes(northwind.title), "the preview still shows the old job title");

  await act(async () => experienceButton(container, "Collapse Acme Corp").click());
  await settle();
  const chevron = experienceButton(container, "Expand Acme Corp · Staff Engineer");
  assert.ok(document.activeElement === chevron, "focus isn't on the edited row's chevron");
  const card = textOf(experienceCard(container));
  assert.ok(card.includes(edits.dates), "the collapsed row doesn't show the new dates");
  assert.ok(!card.includes(northwind.company), "the collapsed row still shows the old company");
  await unmount();
});

test('removing an open experience entry drops it from the store, the list and the preview, and moves focus to "Add experience"', async () => {
  const { container, resume, unmount } = await renderFrame();
  const [northwind, ...others] = resume()?.experience.items ?? [];
  assert.ok(northwind, "the store has no experience entries");
  await act(async () => experienceButton(container, "Expand Northwind Labs · Senior Frontend Engineer").click());
  await settle();

  await act(async () => experienceButton(container, "Remove Northwind Labs").click());
  await settle();

  assert.deepEqual(resume()?.experience.items, others);
  assert.deepEqual(
    [...experienceCard(container).querySelectorAll('button[aria-label^="Expand "]')].map((button) => button.getAttribute("aria-label")),
    ["Expand Brightline Studio · Software Engineer", "Expand Kalye Digital · Junior Web Developer", "Expand Freelance · Web Developer"],
  );
  assert.equal(experienceCard(container).querySelectorAll("h3").length, 0, "an experience form is still open");
  assert.ok(textOf(experienceCard(container)).includes("3 entries"), 'the card doesn\'t count "3 entries"');
  assert.ok(document.activeElement === experienceButton(container, "Add experience"), 'focus isn\'t on "Add experience"');
  // The title, not the company: a reference in the preview works at Northwind Labs too.
  assert.ok(!previewText(container).includes(northwind.title), "the preview still shows the removed entry");
  await unmount();
});

// Whether the preview's Experience section shows `before`'s job title above `after`'s. The title, not the
// company: a reference in the preview works at Northwind Labs too.
const experienceShowsAbove = (container: HTMLElement, before: { title: string }, after: { title: string }) => {
  const text = textOf(previewExperience(container));
  return text.includes(before.title) && text.includes(after.title) && text.indexOf(before.title) < text.indexOf(after.title);
};

const NORTHWIND_ROW = "Northwind Labs · Senior Frontend Engineer";
const BRIGHTLINE_ROW = "Brightline Studio · Software Engineer";

// Gives each experience row a box, stacked 44px apart, as jsdom lays nothing out, and returns the Northwind Labs handle.
const layOutExperienceRows = (container: HTMLElement) => {
  const handles = [...experienceCard(container).querySelectorAll('button[aria-label^="Drag "]:not([aria-label="Drag Experience"])')];
  assert.equal(handles.length, 4, "the entries don't each have a drag handle");
  handles.forEach((handle, index) => {
    const row = handle.closest("li");
    assert.ok(row, "a drag handle is outside a row");
    row.getBoundingClientRect = () => new window.DOMRect(0, index * 44, 200, 44);
  });
  return experienceButton(container, `Drag ${NORTHWIND_ROW}`);
};

test("moving an experience entry with its row's buttons reorders it, bullets and all, in the store, the preview and the autosaved resume", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [northwind, brightline, ...others] = resume()?.experience.items ?? [];
  assert.ok(northwind && brightline, "the store doesn't start with two experience entries");
  assert.ok(experienceButton(container, `Move ${NORTHWIND_ROW} up`).disabled, "the first entry can move up");
  assert.ok(experienceButton(container, "Move Freelance · Web Developer down").disabled, "the last entry can move down");

  await act(async () => experienceButton(container, `Move ${BRIGHTLINE_ROW} up`).click());
  await settle();

  assert.deepEqual(resume()?.experience.items, [brightline, northwind, ...others], "the store didn't move the entry up with its bullets");
  assert.ok(experienceShowsAbove(container, brightline, northwind), "the preview didn't move the entry up");
  // Each entry's first bullet sits between its title and the other entry's.
  const preview = textOf(previewExperience(container));
  const at = (text: string | undefined) => preview.indexOf(text ?? "missing");
  assert.ok(at(brightline.title) < at(brightline.bullets[0]?.text) && at(brightline.bullets[0]?.text) < at(northwind.title), "Brightline Studio's bullets didn't move with it");
  assert.ok(at(northwind.title) < at(northwind.bullets[0]?.text), "Northwind Labs' bullets didn't move with it");
  assert.ok(experienceButton(container, `Move ${BRIGHTLINE_ROW} up`).disabled, "the entry moved to the top can still move up");
  const statuses = [...container.querySelectorAll('section[aria-label="Editor"] [role="status"]')].map((region) => region.textContent);
  assert.ok(statuses.includes("Moved experience entry 2 to position 1 of 4."), `no status announces the move: ${statuses.join(" | ")}`);
  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { experience: { items: { id: string }[] } } | null;
  assert.deepEqual(
    saved?.experience.items.map((item) => item.id),
    [brightline, northwind, ...others].map((item) => item.id),
    "the move wasn't autosaved",
  );

  await act(async () => experienceButton(container, `Move ${BRIGHTLINE_ROW} down`).click());
  await settle();

  assert.deepEqual(resume()?.experience.items, [northwind, brightline, ...others], "the store didn't move the entry back down");
  assert.ok(experienceShowsAbove(container, northwind, brightline), "the preview didn't move the entry back down");
  await unmount();
});

test("moving the last of three bullets to the top with its buttons reorders it in the store, the form, the preview and the autosaved resume", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [first, second, third] = resume()?.experience.items[0]?.bullets ?? [];
  assert.ok(first && second && third, "Northwind Labs doesn't start with three bullets");
  await act(async () => experienceButton(container, `Expand ${NORTHWIND_ROW}`).click());
  await settle();

  await act(async () => experienceButton(container, "Move bullet 3 up").click());
  await settle();
  await act(async () => experienceButton(container, "Move bullet 2 up").click());
  await settle();

  assert.deepEqual(resume()?.experience.items[0]?.bullets, [third, first, second], "the store didn't move the last bullet to the top");
  assert.equal(bulletInputs(container)[0]?.value, third.text, "the form's first bullet isn't the moved one");
  const preview = textOf(previewExperience(container));
  assert.ok(preview.indexOf(third.text) !== -1 && preview.indexOf(third.text) < preview.indexOf(first.text), "the preview didn't move the last bullet to the top");
  const statuses = [...container.querySelectorAll('section[aria-label="Editor"] [role="status"]')].map((region) => region.textContent);
  assert.ok(statuses.includes("Moved bullet 2 to position 1 of 3."), `no status announces the move: ${statuses.join(" | ")}`);
  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { experience: { items: { bullets: { id: string }[] }[] } } | null;
  assert.deepEqual(
    saved?.experience.items[0]?.bullets.map((bullet) => bullet.id),
    [third, first, second].map((bullet) => bullet.id),
    "the move wasn't autosaved",
  );
  await unmount();
});

test("moving the open experience entry with its form's buttons reorders it and keeps its form open", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [northwind, brightline, ...others] = resume()?.experience.items ?? [];
  assert.ok(northwind && brightline, "the store doesn't start with two experience entries");
  await act(async () => experienceButton(container, `Expand ${BRIGHTLINE_ROW}`).click());
  await settle();

  await act(async () => experienceButton(container, "Move Brightline Studio up").click());
  await settle();

  assert.deepEqual(resume()?.experience.items, [brightline, northwind, ...others], "the store didn't move the open entry up");
  assert.ok(experienceShowsAbove(container, brightline, northwind), "the preview didn't move the open entry up");
  assert.equal(experienceInput(container, "Company").value, brightline.company, "the open form isn't the moved entry's");
  assert.deepEqual(
    bulletInputs(container).map((input) => input.value),
    brightline.bullets.map((bullet) => bullet.text),
    "the open form lost the moved entry's bullets",
  );

  assert.ok(experienceButton(container, "Move Brightline Studio up").disabled, "the open entry moved to the top can still move up");
  await unmount();
});

// Moves away from the ends, which disable no button: focus stays on the clicked button as its entry moves.
test("moving an experience entry down with its row's button, not to the bottom, keeps focus on that button", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [northwind, brightline, ...others] = resume()?.experience.items ?? [];
  assert.ok(northwind && brightline && others.length > 0, "the store doesn't start with three experience entries");
  const down = experienceButton(container, `Move ${NORTHWIND_ROW} down`);

  down.focus();
  await act(async () => down.click());
  await settle();

  assert.deepEqual(resume()?.experience.items, [brightline, northwind, ...others], "the store didn't move the entry down");
  assert.ok(document.activeElement === down, "focus left the moved entry's move down button");
  await unmount();
});

test("moving the open experience entry down with its form's button, not to the bottom, keeps focus on that button", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [northwind, brightline, ...others] = resume()?.experience.items ?? [];
  assert.ok(northwind && brightline && others.length > 0, "the store doesn't start with three experience entries");
  await act(async () => experienceButton(container, `Expand ${NORTHWIND_ROW}`).click());
  await settle();
  const down = experienceButton(container, "Move Northwind Labs down");

  down.focus();
  await act(async () => down.click());
  await settle();

  assert.deepEqual(resume()?.experience.items, [brightline, northwind, ...others], "the store didn't move the open entry down");
  assert.ok(document.activeElement === down, "focus left the open entry's move down button");
  await unmount();
});

test("moving an education entry to the top with its row's button hands focus to its move down button", async () => {
  const { container, unmount } = await renderWithTwoSchools();
  const up = educationButton(container, "Move Ateneo de Manila University up");

  up.focus();
  await act(async () => up.click());
  await settle();

  assert.ok(up.disabled, "the entry moved to the top can still move up");
  assert.ok(
    document.activeElement === educationButton(container, "Move Ateneo de Manila University down"),
    "focus didn't move to the moved entry's move down button",
  );
  await unmount();
});

test("dragging an experience entry's handle onto the next entry swaps them in the store, the preview and the autosaved resume", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [northwind, brightline, ...others] = resume()?.experience.items ?? [];
  assert.ok(northwind && brightline, "the store doesn't start with two experience entries");
  const handle = layOutExperienceRows(container);

  await act(async () => {
    handle.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, button: 0, clientX: 100, clientY: 22 }));
  });
  await act(async () => {
    document.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 100, clientY: 44 }));
    document.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 100, clientY: 66 }));
  });
  await act(async () => {
    document.dispatchEvent(new window.MouseEvent("mouseup", { bubbles: true, button: 0, clientX: 100, clientY: 66 }));
  });
  await settle();

  assert.deepEqual(resume()?.experience.items, [brightline, northwind, ...others], "the store didn't swap the entries");
  assert.ok(experienceShowsAbove(container, brightline, northwind), "the preview didn't swap the entries");
  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { experience: { items: { id: string }[] } } | null;
  assert.deepEqual(
    saved?.experience.items.map((item) => item.id),
    [brightline, northwind, ...others].map((item) => item.id),
    "the drag wasn't autosaved",
  );
  await unmount();
});

test("dragging the open experience entry's title grip onto the next entry swaps them and keeps its form open", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [northwind, brightline, ...others] = resume()?.experience.items ?? [];
  assert.ok(northwind && brightline, "the store doesn't start with two experience entries");
  await act(async () => experienceButton(container, `Expand ${NORTHWIND_ROW}`).click());
  await settle();
  const handles = [...experienceCard(container).querySelectorAll('button[aria-label^="Drag "]:not([aria-label^="Drag bullet "]):not([aria-label="Drag Experience"])')];
  assert.equal(handles.length, 4, "the open entry's title row has no drag handle");
  handles.forEach((candidate, index) => {
    const row = candidate.closest("li");
    assert.ok(row, "a drag handle is outside a row");
    row.getBoundingClientRect = () => new window.DOMRect(0, index * 44, 200, 44);
  });
  const handle = experienceButton(container, `Drag ${northwind.company}`);

  await act(async () => {
    handle.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, button: 0, clientX: 100, clientY: 22 }));
  });
  await act(async () => {
    document.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 100, clientY: 44 }));
    document.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 100, clientY: 66 }));
  });
  await act(async () => {
    document.dispatchEvent(new window.MouseEvent("mouseup", { bubbles: true, button: 0, clientX: 100, clientY: 66 }));
  });
  await settle();

  assert.deepEqual(resume()?.experience.items, [brightline, northwind, ...others], "the store didn't swap the entries");
  assert.ok(experienceShowsAbove(container, brightline, northwind), "the preview didn't swap the entries");
  assert.equal(experienceInput(container, "Company").value, northwind.company, "the open form isn't the dragged entry's");
  // Lets the autosave land here, not in a later test.
  await wait(AUTOSAVE_DELAY_MS);
  await unmount();
});

test("picking up an experience entry's handle with Space and moving it down swaps the entries, announced as an experience entry", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [northwind, brightline, ...others] = resume()?.experience.items ?? [];
  assert.ok(northwind && brightline, "the store doesn't start with two experience entries");
  const handle = layOutExperienceRows(container);
  handle.focus();
  const press = (code: string) =>
    act(async () => {
      handle.dispatchEvent(new window.KeyboardEvent("keydown", { bubbles: true, cancelable: true, code, key: code === "Space" ? " " : code }));
    });

  await press("Space");
  // dnd-kit listens for the arrow keys from a timeout set at pickup (1ms on the mocked clock).
  await wait(1);
  await press("ArrowDown");
  await press("Space");
  await settle();

  assert.deepEqual(resume()?.experience.items, [brightline, northwind, ...others], "the store didn't swap the entries");
  assert.ok(experienceShowsAbove(container, brightline, northwind), "the preview didn't swap the entries");
  // The links' and the education entries' sortable lists have live regions of their own.
  const announced = [...document.querySelectorAll('[id^="DndLiveRegion"][aria-live]')].map((region) => region.textContent);
  assert.ok(announced.includes("Dropped experience entry 1 at position 2 of 4."), `the drop wasn't announced as an experience entry: ${announced.join(" | ")}`);
  await unmount();
});

// Opens Northwind Labs and gives each of its bullet rows a box, stacked 44px apart, as jsdom lays nothing out.
const openNorthwindWithBulletRows = async (container: HTMLElement) => {
  await act(async () => experienceButton(container, `Expand ${NORTHWIND_ROW}`).click());
  await settle();
  const handles = [...experienceCard(container).querySelectorAll('button[aria-label^="Drag bullet "]')];
  assert.equal(handles.length, 3, "the bullets don't each have a drag handle");
  handles.forEach((handle, index) => {
    const row = handle.closest("li");
    assert.ok(row, "a drag handle is outside a row");
    row.getBoundingClientRect = () => new window.DOMRect(0, index * 44, 200, 44);
  });
};

test("dragging the last of three bullets' handle to the top moves it there in the store, the form, the preview and the autosaved resume", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [first, second, third] = resume()?.experience.items[0]?.bullets ?? [];
  assert.ok(first && second && third, "Northwind Labs doesn't start with three bullets");
  await openNorthwindWithBulletRows(container);
  const handle = experienceButton(container, "Drag bullet 3");

  await act(async () => {
    handle.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, button: 0, clientX: 100, clientY: 110 }));
  });
  await act(async () => {
    document.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 100, clientY: 66 }));
    document.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 100, clientY: 22 }));
  });
  await act(async () => {
    document.dispatchEvent(new window.MouseEvent("mouseup", { bubbles: true, button: 0, clientX: 100, clientY: 22 }));
  });
  await settle();

  assert.deepEqual(resume()?.experience.items[0]?.bullets, [third, first, second], "the store didn't move the last bullet to the top");
  assert.equal(bulletInputs(container)[0]?.value, third.text, "the form's first bullet isn't the dragged one");
  const preview = textOf(previewExperience(container));
  assert.ok(preview.indexOf(third.text) !== -1 && preview.indexOf(third.text) < preview.indexOf(first.text), "the preview didn't move the bullet to the top");
  // Also runs out dnd-kit's 50ms timer that stops blocking clicks after a drag, so later tests can click.
  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { experience: { items: { bullets: { id: string }[] }[] } } | null;
  assert.deepEqual(
    saved?.experience.items[0]?.bullets.map((bullet) => bullet.id),
    [third, first, second].map((bullet) => bullet.id),
    "the drag wasn't autosaved",
  );
  await unmount();
});

test("picking up a bullet's handle with Space and moving it up moves the bullet, announced as a bullet", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [first, second, third] = resume()?.experience.items[0]?.bullets ?? [];
  assert.ok(first && second && third, "Northwind Labs doesn't start with three bullets");
  await openNorthwindWithBulletRows(container);
  const handle = experienceButton(container, "Drag bullet 3");
  handle.focus();
  const press = (code: string) =>
    act(async () => {
      handle.dispatchEvent(new window.KeyboardEvent("keydown", { bubbles: true, cancelable: true, code, key: code === "Space" ? " " : code }));
    });

  await press("Space");
  // dnd-kit listens for the arrow keys from a timeout set at pickup (1ms on the mocked clock).
  await wait(1);
  await press("ArrowUp");
  await press("Space");
  await settle();

  assert.deepEqual(resume()?.experience.items[0]?.bullets, [first, third, second], "the store didn't move the bullet up");
  // The links', the education and the experience entries' sortable lists have live regions of their own.
  const announced = [...document.querySelectorAll('[id^="DndLiveRegion"][aria-live]')].map((region) => region.textContent);
  assert.ok(announced.includes("Dropped bullet 3 at position 2 of 3."), `the drop wasn't announced as a bullet: ${announced.join(" | ")}`);
  await unmount();
});

// The accent drop lines the Experience card draws, each with the row it belongs to and its side.
const dropLines = (container: HTMLElement) =>
  [...experienceCard(container).querySelectorAll('li > span.bg-accent[aria-hidden="true"]')].map((line) => ({
    row: line.parentElement,
    side: line.classList.contains("-bottom-1") ? "after" : line.classList.contains("-top-1") ? "before" : "nowhere",
  }));

// The bullet row whose drag handle is "Drag bullet <n>".
const bulletRow = (container: HTMLElement, n: number) => experienceButton(container, `Drag bullet ${n}`).closest("li");

test("while a bullet is dragged with the keyboard, an accent line shows where it will drop, and goes on the drop or a cancel", async () => {
  const { container, unmount } = await renderFrame();
  await openNorthwindWithBulletRows(container);
  const pickUp = async (n: number) => {
    const handle = experienceButton(container, `Drag bullet ${n}`);
    handle.focus();
    const press = (code: string) =>
      act(async () => {
        handle.dispatchEvent(new window.KeyboardEvent("keydown", { bubbles: true, cancelable: true, code, key: code === "Space" ? " " : code }));
      });
    await press("Space");
    // dnd-kit listens for the arrow keys from a timeout set at pickup (1ms on the mocked clock).
    await wait(1);
    return press;
  };

  let press = await pickUp(1);
  assert.deepEqual(dropLines(container), [], "a line shows before the bullet moves");
  await press("ArrowDown");
  let lines = dropLines(container);
  assert.equal(lines.length, 1, "dragging the first bullet down doesn't show one drop line");
  assert.ok(lines[0].row === bulletRow(container, 2), "the line isn't on the second bullet's row");
  assert.equal(lines[0].side, "after", "the line isn't below the second bullet");
  await press("Escape");
  await settle();
  assert.deepEqual(dropLines(container), [], "the line stays after a cancel");

  press = await pickUp(3);
  await press("ArrowUp");
  lines = dropLines(container);
  assert.equal(lines.length, 1, "dragging the last bullet up doesn't show one drop line");
  assert.ok(lines[0].row === bulletRow(container, 2), "the line isn't on the second bullet's row");
  assert.equal(lines[0].side, "before", "the line isn't above the second bullet");
  await press("Space");
  await settle();
  assert.deepEqual(dropLines(container), [], "the line stays after the drop");
  await unmount();
});

// Also stacks the closed experience entry rows 44px apart below the first, over the bullet rows, so a bullet dragged
// down crosses Brightline Studio's row. The open entry's title grip is left out: its row holds the bullet rows.
const openNorthwindOverEntryRows = async (container: HTMLElement) => {
  await openNorthwindWithBulletRows(container);
  const bullet = experienceButton(container, "Drag bullet 1");
  const handles = [...experienceCard(container).querySelectorAll('button[aria-label^="Drag "]:not([aria-label^="Drag bullet "])')].filter(
    (handle) => !handle.closest("li")?.contains(bullet),
  );
  assert.equal(handles.length, 3, "the closed entries don't each have a drag handle");
  handles.forEach((handle, index) => {
    const row = handle.closest("li");
    assert.ok(row, "a drag handle is outside a row");
    row.getBoundingClientRect = () => new window.DOMRect(0, (index + 1) * 44, 200, 44);
  });
};

const entryAnnouncements = () =>
  [...document.querySelectorAll('[id^="DndLiveRegion"][aria-live]')]
    .map((region) => region.textContent ?? "")
    .filter((text) => text.includes("experience entry"));

test("dragging a bullet's handle across another entry's row moves the bullet and leaves the entries in place", async () => {
  const { container, resume, unmount } = await renderFrame();
  const entries = resume()?.experience.items ?? [];
  const [northwind, brightline] = entries;
  const [first, second, third] = northwind?.bullets ?? [];
  assert.ok(northwind && brightline && first && second && third, "Northwind Labs doesn't start above Brightline Studio with three bullets");
  await openNorthwindOverEntryRows(container);
  const handle = experienceButton(container, "Drag bullet 1");

  await act(async () => {
    handle.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, button: 0, clientX: 100, clientY: 22 }));
  });
  await act(async () => {
    document.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 100, clientY: 66 }));
    document.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 100, clientY: 110 }));
  });
  await act(async () => {
    document.dispatchEvent(new window.MouseEvent("mouseup", { bubbles: true, button: 0, clientX: 100, clientY: 110 }));
  });
  await settle();

  assert.deepEqual(resume()?.experience.items[0]?.bullets, [second, third, first], "the store didn't move the bullet to the bottom");
  assert.deepEqual(resume()?.experience.items.map((item) => item.id), entries.map((item) => item.id), "the bullet drag moved an entry");
  assert.ok(experienceShowsAbove(container, northwind, brightline), "the preview moved Northwind Labs below Brightline Studio");
  assert.deepEqual(entryAnnouncements(), [], "an experience entry drag was announced");
  // Also runs out dnd-kit's 50ms timer that stops blocking clicks after a drag, so later tests can click.
  await wait(AUTOSAVE_DELAY_MS);
  await unmount();
});

test("picking up a bullet's handle with Space and moving it down moves the bullet and leaves the entries in place", async () => {
  const { container, resume, unmount } = await renderFrame();
  const entries = resume()?.experience.items ?? [];
  const [northwind, brightline] = entries;
  const [first, second, third] = northwind?.bullets ?? [];
  assert.ok(northwind && brightline && first && second && third, "Northwind Labs doesn't start above Brightline Studio with three bullets");
  await openNorthwindOverEntryRows(container);
  const handle = experienceButton(container, "Drag bullet 1");
  handle.focus();
  const press = (code: string) =>
    act(async () => {
      handle.dispatchEvent(new window.KeyboardEvent("keydown", { bubbles: true, cancelable: true, code, key: code === "Space" ? " " : code }));
    });

  await press("Space");
  // dnd-kit listens for the arrow keys from a timeout set at pickup (1ms on the mocked clock).
  await wait(1);
  await press("ArrowDown");
  await press("ArrowDown");
  await press("Space");
  await settle();

  assert.deepEqual(resume()?.experience.items[0]?.bullets, [second, third, first], "the store didn't move the bullet to the bottom");
  assert.deepEqual(resume()?.experience.items.map((item) => item.id), entries.map((item) => item.id), "the bullet drag moved an entry");
  assert.ok(experienceShowsAbove(container, northwind, brightline), "the preview moved Northwind Labs below Brightline Studio");
  assert.deepEqual(entryAnnouncements(), [], "an experience entry drag was announced");
  await unmount();
});

test('clicking "Add bullet" adds an empty bullet to the open entry, and typing in it shows it in the preview', async () => {
  const { container, resume, unmount } = await renderFrame();
  const [northwind] = resume()?.experience.items ?? [];
  assert.ok(northwind, "the store has no experience entries");
  const texts = northwind.bullets.map((bullet) => bullet.text);
  await act(async () => experienceButton(container, "Expand Northwind Labs · Senior Frontend Engineer").click());
  await settle();

  await act(async () => experienceButton(container, "Add bullet").click());
  await settle();

  assert.deepEqual(
    resume()?.experience.items[0]?.bullets.map((bullet) => bullet.text),
    [...texts, ""],
  );
  const inputs = bulletInputs(container);
  assert.deepEqual(
    inputs.map((input) => input.value),
    [...texts, ""],
  );
  const added = inputs.at(-1);
  assert.ok(added, "no bullet input was added");
  await typeInto(added, "Ran the on-call rotation");
  await settle();
  assert.equal(resume()?.experience.items[0]?.bullets.at(-1)?.text, "Ran the on-call rotation");
  assert.ok(previewText(container).includes("Ran the on-call rotation"), "the preview doesn't show the new bullet");
  await unmount();
});

test('clicking "Add bullet" focuses the bullet it appends', async () => {
  const { container, unmount } = await renderFrame();
  await act(async () => experienceButton(container, "Expand Northwind Labs · Senior Frontend Engineer").click());
  await settle();

  await act(async () => experienceButton(container, "Add bullet").click());
  await settle();

  const inputs = bulletInputs(container);
  assert.equal(inputs.length, 4, "no bullet input was appended");
  assert.ok(document.activeElement === inputs[3], "focus isn't on the appended bullet");
  await unmount();
});

test("pressing Enter in a bullet adds an empty bullet below it and focuses it", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [northwind] = resume()?.experience.items ?? [];
  assert.ok(northwind, "the store has no experience entries");
  const [first, second, third] = northwind.bullets;
  assert.ok(first && second && third, "the first entry doesn't have three bullets");
  await act(async () => experienceButton(container, "Expand Northwind Labs · Senior Frontend Engineer").click());
  await settle();

  const firstInput = bulletInputs(container)[0];
  assert.ok(firstInput, "there is no first bullet input");
  firstInput.focus();
  await act(async () => {
    firstInput.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  });
  await settle();

  const bullets = resume()?.experience.items[0]?.bullets ?? [];
  assert.deepEqual(
    bullets.map((bullet) => bullet.text),
    [first.text, "", second.text, third.text],
  );
  assert.ok(![first, second, third].some((bullet) => bullet.id === bullets[1]?.id), "the added bullet has no new id");
  const inputs = bulletInputs(container);
  assert.deepEqual(
    inputs.map((input) => input.value),
    [first.text, "", second.text, third.text],
  );
  assert.ok(document.activeElement === inputs[1], "focus isn't on the bullet added below bullet 1");
  await unmount();
});

test("editing and removing a bullet of the open entry changes it in the store and the form", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [northwind] = resume()?.experience.items ?? [];
  assert.ok(northwind, "the store has no experience entries");
  const [first, second, third] = northwind.bullets;
  assert.ok(first && second && third, "the first entry doesn't have three bullets");
  await act(async () => experienceButton(container, "Expand Northwind Labs · Senior Frontend Engineer").click());
  await settle();

  const secondInput = bulletInputs(container)[1];
  assert.ok(secondInput, "there is no second bullet input");
  await typeInto(secondInput, "Halved the bundle size");
  await settle();
  const edited = { ...second, text: "Halved the bundle size" };
  assert.deepEqual(resume()?.experience.items[0]?.bullets, [first, edited, third]);
  assert.ok(previewText(container).includes(edited.text), "the preview doesn't show the edited bullet");

  await act(async () => experienceButton(container, "Remove bullet 1").click());
  await settle();
  assert.deepEqual(resume()?.experience.items[0]?.bullets, [edited, third]);
  assert.deepEqual(
    bulletInputs(container).map((input) => input.value),
    [edited.text, third.text],
  );
  await unmount();
});

test("removing a bullet of the open entry drops it from the preview and keeps the others", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [northwind] = resume()?.experience.items ?? [];
  assert.ok(northwind, "the store has no experience entries");
  const [first, , third] = northwind.bullets;
  assert.ok(first && third, "the first entry doesn't have three bullets");
  const previewBullets = () => [...previewExperience(container).querySelectorAll("li")].map((item) => textOf(item));
  assert.ok(previewBullets().includes(first.text), "the preview doesn't show the first bullet before its removal");
  await act(async () => experienceButton(container, "Expand Northwind Labs · Senior Frontend Engineer").click());
  await settle();

  await act(async () => experienceButton(container, "Remove bullet 1").click());
  await settle();

  const bullets = previewBullets();
  assert.ok(!bullets.includes(first.text), "the preview still shows the removed bullet");
  assert.ok(bullets.includes("Cut dashboard load time by 38% through code-splitting and image optimisation"), "the preview lost the second bullet");
  assert.ok(bullets.includes(third.text), "the preview lost the third bullet");
  await unmount();
});

test("a bullet typed with Markdown shows bold, italic and a safe link in the preview's Experience section", async () => {
  const { container, unmount } = await renderFrame();
  await act(async () => experienceButton(container, "Expand Northwind Labs · Senior Frontend Engineer").click());
  await settle();

  const [firstInput, secondInput] = bulletInputs(container);
  assert.ok(firstInput && secondInput, "the open entry doesn't have two bullet inputs");
  await typeInto(firstInput, "**Led** a *team* and [site](https://a.com)");
  await typeInto(secondInput, "Shipped [x](javascript:alert(1))");
  await settle();

  const section = previewExperience(container);
  assert.ok(
    [...section.querySelectorAll("li strong")].some((node) => textOf(node) === "Led"),
    'the preview doesn\'t show "Led" in bold',
  );
  assert.ok(
    [...section.querySelectorAll("li em")].some((node) => textOf(node) === "team"),
    'the preview doesn\'t show "team" in italics',
  );
  const links = [...section.querySelectorAll<HTMLAnchorElement>("li a")];
  assert.deepEqual(
    links.map((link) => [link.getAttribute("href"), textOf(link)]),
    [["https://a.com", "site"]],
  );
  assert.ok(!textOf(section).includes("**"), "the preview shows the literal **");
  await unmount();
});

test('an education entry\'s Dates input is described by the hint "e.g. Mon YYYY – Mon YYYY", on a stored and a new entry', async () => {
  const { container, unmount } = await renderFrame();
  const datesHint = () => {
    const describedBy = educationInput(container, "Dates").getAttribute("aria-describedby");
    assert.ok(describedBy, "the Dates input has no aria-describedby");
    return textOf(document.getElementById(describedBy));
  };
  await act(async () => educationButton(container, "Expand University of the Philippines Diliman · B.S. Computer Science").click());
  await settle();
  assert.equal(datesHint(), "e.g. Mon YYYY – Mon YYYY");

  await act(async () => educationButton(container, "Add education").click());
  await settle();
  assert.equal(datesHint(), "e.g. Mon YYYY – Mon YYYY");
  await unmount();
});

test("the Editor pane's Skills card has the same markup as the Skills card drawn alone with the stored skills", async () => {
  const SkillsEditorCard = modules["editor-skills-card"].SkillsEditorCard as FunctionComponent<
    { skills: ResumeState["resume"]["skills"] } & Record<string, unknown>
  >;
  const saved = createExampleResume();
  saved.skills.items = [
    { id: "skills-saved-languages", label: "Languages", items: [{ id: "skills-saved-go", text: "Go" }] },
    { id: "skills-saved-blank", label: "", items: [] },
  ];
  localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify({ state: { resume: saved }, version: RESUME_STORE_VERSION }));
  // useId hands each root its own ids, so the ids and the attributes pointing at them are left out.
  const withoutIds = (html: string) => html.replace(/ (id|for|aria-labelledby|aria-describedby|aria-controls)="[^"]*"/g, "");
  const { container, unmount, resume } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  const wired = [...(editor?.querySelectorAll("section") ?? [])].find((card) => textOf(card.querySelector("h2")) === "Skills");
  assert.ok(wired, "the Editor pane has no Skills card");
  const skills = resume()?.skills;
  assert.ok(skills, "the store has no skills");
  assert.deepEqual(skills.items, saved.skills.items, "the store didn't read back the saved skills");
  const SortableList = modules["builder-sortable-list"].SortableList as FunctionComponent<Record<string, unknown>>;
  const noop = () => {};
  const alone = await render(
    inSectionList(createElement(SkillsEditorCard, {
      skills,
      // Sortable as the wired card is, so its categories have the same drag buttons.
      sortable: { List: (props: object) => createElement(SortableList, { ...props, itemName: "category" }), onMove: noop },
      sortableSkills: { List: (props: object) => createElement(SortableList, { ...props, itemName: "skill", dropIndicator: true }), onMove: noop },
      onToggleVisible: noop,
      onMoveSection: noop,
      onLabelChange: noop,
      onSkillChange: noop,
      onAddSkill: noop,
      onRemoveSkill: noop,
      onAddCategory: noop,
      onRemoveCategory: noop,
      onMoveCategory: noop,
    }), 3),
  );
  assert.equal(withoutIds(wired.outerHTML), withoutIds(aloneCard(alone.container)));
  await alone.unmount();
  await unmount();
});

// The Editor pane's Skills card.
const skillsCard = (container: HTMLElement) => {
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  const card = [...editor.querySelectorAll("section")].find((section) => textOf(section.querySelector("h2")) === "Skills");
  assert.ok(card, "the Editor pane has no Skills card");
  return card;
};

// The values of the Skills card's category label inputs, in order.
const categoryLabels = (card: Element) =>
  [...card.querySelectorAll('input[aria-label^="Category "][aria-label$=" label"]')].map((input) => (input as HTMLInputElement).value);

test("clicking Add category adds a category with an empty label and no skills, and the count follows", async () => {
  const { container, resume, unmount } = await renderFrame();
  const card = skillsCard(container);
  const before = resume()?.skills.items ?? [];
  assert.equal(before.length, 3, "the design doesn't have three categories");
  assert.ok(textOf(card).includes("3 categories"), "the Skills card doesn't count three categories");
  const button = [...card.querySelectorAll("button")].find((candidate) => textOf(candidate) === "Add category");
  assert.ok(button, "the Skills card has no Add category button");

  await act(async () => button.click());
  await settle();

  const items = resume()?.skills.items ?? [];
  assert.equal(items.length, 4, "the store didn't add a category");
  assert.deepEqual(items.slice(0, -1), before, "adding a category changed the existing ones");
  const added = items.at(-1);
  assert.ok(added, "no category was added");
  assert.deepEqual(added, { id: added.id, label: "", items: [] });
  assert.ok(!before.some((category) => category.id === added.id), "the new category reuses an existing id");
  assert.deepEqual(categoryLabels(card), ["Languages", "Frameworks", "Tools", ""], "the Skills card doesn't show an empty fourth category");
  assert.ok(textOf(card).includes("4 categories"), "the count didn't follow the new category");

  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { skills: { items: { id: string; label: string }[] } } | null;
  assert.ok(saved, "nothing was saved");
  assert.deepEqual(
    saved.skills.items.map((category) => category.id),
    items.map((category) => category.id),
    "the new category wasn't autosaved",
  );
  await unmount();
});

test("typing a category's label stores and autosaves it on that category only", async () => {
  const { container, resume, unmount } = await renderFrame();
  const card = skillsCard(container);
  const [first, renamed, last] = resume()?.skills.items ?? [];
  assert.ok(first && renamed && last, "the design has fewer than three categories");
  const input = card.querySelector('input[aria-label="Category 2 label"]');
  assert.ok(input instanceof window.HTMLInputElement, "the Skills card has no label input for the second category");

  await typeInto(input, "Libraries");
  assert.deepEqual(resume()?.skills.items, [first, { ...renamed, label: "Libraries" }, last], "the store didn't rename only that category");
  assert.equal(input.value, "Libraries");

  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { skills: { items: { label: string }[] } } | null;
  assert.ok(saved, "nothing was saved");
  assert.equal(saved.skills.items[1]?.label, "Libraries", "the label wasn't autosaved");
  await unmount();
});

test("removing a category takes it out of the Skills card and the autosaved resume, and the count follows", async () => {
  const { container, resume, unmount } = await renderFrame();
  const card = skillsCard(container);
  const [first, removed, last] = resume()?.skills.items ?? [];
  assert.ok(first && removed && last, "the design has fewer than three categories");
  const button = card.querySelector(`button[aria-label="Remove category ${removed.label}"]`);
  assert.ok(button instanceof window.HTMLButtonElement, "the second category has no remove button");

  await act(async () => button.click());
  await settle();

  assert.deepEqual(resume()?.skills.items, [first, last], "the store didn't drop only the removed category");
  assert.deepEqual(categoryLabels(card), [first.label, last.label], "the Skills card still shows the removed category");
  assert.ok(textOf(card).includes("2 categories"), "the count didn't follow the removal");

  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { skills: { items: { id: string }[] } } | null;
  assert.ok(saved, "nothing was saved");
  assert.deepEqual(
    saved.skills.items.map((category) => category.id),
    [first.id, last.id],
    "the removal wasn't autosaved",
  );
  await unmount();
});

test("a category's up and down buttons move it one place in the Skills card, the store, the preview and the autosaved resume, and the move is announced", async () => {
  const { container, resume, unmount } = await renderFrame();
  const card = skillsCard(container);
  const [first, second, last] = resume()?.skills.items ?? [];
  assert.ok(first && second && last, "the design has fewer than three categories");
  const moveButton = (label: string) => {
    const button = card.querySelector(`button[aria-label="${label}"]`);
    assert.ok(button instanceof window.HTMLButtonElement, `the Skills card has no "${label}" button`);
    return button;
  };
  assert.ok(moveButton(`Move ${first.label} up`).disabled, "the first category can move up");
  assert.ok(moveButton(`Move ${last.label} down`).disabled, "the last category can move down");

  await act(async () => moveButton(`Move ${first.label} down`).click());
  await settle();

  assert.deepEqual(resume()?.skills.items, [second, first, last], "the store didn't move the category down");
  assert.deepEqual(categoryLabels(card), [second.label, first.label, last.label], "the Skills card didn't move the category down");
  assert.ok(moveButton(`Move ${second.label} up`).disabled, "the category moved to the top can still move up");
  const statuses = [...container.querySelectorAll('section[aria-label="Editor"] [role="status"]')].map((region) => region.textContent);
  assert.ok(statuses.includes("Moved category 1 to position 2 of 3."), `no status announces the move: ${statuses.join(" | ")}`);
  const previewLabels = () => skillsLines(container).map((line) => line.split(":")[0]);
  assert.deepEqual(previewLabels(), [second.label, first.label, last.label], "the preview didn't move the category down");
  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { skills: { items: { id: string }[] } } | null;
  assert.deepEqual(saved?.skills.items.map((category) => category.id), [second.id, first.id, last.id], "the move wasn't autosaved");

  await act(async () => moveButton(`Move ${first.label} up`).click());
  await settle();

  assert.deepEqual(resume()?.skills.items, [first, second, last], "the store didn't move the category back up");
  assert.deepEqual(categoryLabels(card), [first.label, second.label, last.label], "the Skills card didn't move the category back up");
  assert.deepEqual(previewLabels(), [first.label, second.label, last.label], "the preview didn't move the category back up");
  await unmount();
});

test("picking up a category's handle with Space and moving it down swaps it with the next in the Skills card, the store, the preview and the autosaved resume, announced as a category", async () => {
  const { container, resume, unmount } = await renderFrame();
  const card = skillsCard(container);
  const [first, second, last] = resume()?.skills.items ?? [];
  assert.ok(first && second && last, "the design has fewer than three categories");
  // jsdom lays nothing out, so each category block gets a box, stacked 80px apart.
  // By name, as each skill chip has a drag handle too.
  const handles = [first, second, last].map((category) => card.querySelector(`button[aria-label="Drag ${category.label}"]`));
  handles.forEach((handle, index) => {
    assert.ok(handle instanceof window.HTMLButtonElement, "a category has no drag handle");
    const block = handle.closest("li");
    assert.ok(block, "a drag handle is outside a category");
    block.getBoundingClientRect = () => new window.DOMRect(0, index * 80, 200, 80);
  });
  const handle = handles[0];
  assert.ok(handle instanceof window.HTMLButtonElement, `the Skills card has no "Drag ${first.label}" button`);

  await keyboardDrag(handle, "ArrowDown");

  assert.deepEqual(resume()?.skills.items, [second, first, last], "the store didn't swap the categories");
  assert.deepEqual(categoryLabels(card), [second.label, first.label, last.label], "the Skills card didn't swap the categories");
  assert.deepEqual(
    skillsLines(container).map((line) => line.split(":")[0]),
    [second.label, first.label, last.label],
    "the preview didn't swap the categories",
  );
  // The links', education entries' and experience entries' sortable lists have live regions of their own.
  const announced = [...document.querySelectorAll('[id^="DndLiveRegion"][aria-live]')].map((region) => region.textContent);
  assert.ok(announced.includes("Dropped category 1 at position 2 of 3."), `the drop wasn't announced as a category: ${announced.join(" | ")}`);
  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { skills: { items: { id: string }[] } } | null;
  assert.deepEqual(saved?.skills.items.map((category) => category.id), [second.id, first.id, last.id], "the drag wasn't autosaved");
  await unmount();
});

test("picking up a skill chip's handle with Space and moving it right swaps it with the next skill in the store and the category's preview line, and leaves the categories in place", async () => {
  const { container, resume, unmount } = await renderFrame();
  const card = skillsCard(container);
  const [languages, ...others] = resume()?.skills.items ?? [];
  assert.ok(languages && languages.items.length >= 3, "the first category has fewer than three skills");
  const [a, b, ...rest] = languages.items;
  assert.equal(skillsLine(container, languages.label), `${languages.label}: ${[a, b, ...rest].map((skill) => skill.text).join(", ")}`);
  // jsdom lays nothing out, so each chip gets a box, side by side 80px apart.
  languages.items.forEach((skill, index) => {
    const chip = card.querySelector(`button[aria-label="Drag ${skill.text} in ${languages.label}"]`)?.closest("li");
    assert.ok(chip, `the Skills card has no drag handle for ${skill.text}`);
    chip.getBoundingClientRect = () => new window.DOMRect(index * 80, 0, 70, 24);
  });
  const handle = card.querySelector(`button[aria-label="Drag ${a.text} in ${languages.label}"]`);
  assert.ok(handle instanceof window.HTMLButtonElement, `the Skills card has no "Drag ${a.text} in ${languages.label}" button`);

  await keyboardDrag(handle, "ArrowRight");

  assert.deepEqual(resume()?.skills.items, [{ ...languages, items: [b, a, ...rest] }, ...others], "the store didn't swap only those skills");
  assert.equal(
    skillsLine(container, languages.label),
    `${languages.label}: ${[b, a, ...rest].map((skill) => skill.text).join(", ")}`,
    "the preview line didn't follow the move",
  );
  const announced = [...document.querySelectorAll('[id^="DndLiveRegion"][aria-live]')].map((region) => region.textContent);
  assert.ok(announced.includes(`Dropped skill 1 at position 2 of ${languages.items.length}.`), `the drop wasn't announced as a skill: ${announced.join(" | ")}`);
  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { skills: { items: { items: { id: string }[] }[] } } | null;
  assert.deepEqual(saved?.skills.items[0]?.items.map((skill) => skill.id), [b.id, a.id, ...rest.map((skill) => skill.id)], "the move wasn't autosaved");
  await unmount();
});

test("dragging a skill chip's handle over another category drops it in its own category only, and leaves the categories in place", async () => {
  const { container, resume, unmount } = await renderFrame();
  const card = skillsCard(container);
  const categories = resume()?.skills.items ?? [];
  const [languages, frameworks, ...others] = categories;
  assert.ok(languages && frameworks && languages.items.length >= 3, "the design doesn't start with a category of three skills above another");
  const [a, b, c, ...rest] = languages.items;
  // jsdom lays nothing out: category blocks stack 80px apart, and each category's chips sit side by side 80px apart on its first line.
  categories.forEach((category, row) => {
    const block = card.querySelector(`button[aria-label="Drag ${category.label}"]`)?.closest("li");
    assert.ok(block, `the Skills card has no drag handle for ${category.label}`);
    block.getBoundingClientRect = () => new window.DOMRect(0, row * 80, 400, 80);
    category.items.forEach((skill, index) => {
      const chip = card.querySelector(`button[aria-label="Drag ${skill.text} in ${category.label}"]`)?.closest("li");
      assert.ok(chip, `the Skills card has no drag handle for ${skill.text} in ${category.label}`);
      chip.getBoundingClientRect = () => new window.DOMRect(index * 80, row * 80, 70, 24);
    });
  });
  const handle = card.querySelector(`button[aria-label="Drag ${a.text} in ${languages.label}"]`);
  assert.ok(handle instanceof window.HTMLButtonElement, `the Skills card has no "Drag ${a.text} in ${languages.label}" button`);

  // From the first chip to above Frameworks' third chip, which lines up under Languages' third chip.
  await act(async () => {
    handle.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, button: 0, clientX: 35, clientY: 12 }));
  });
  await act(async () => {
    document.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 115, clientY: 52 }));
    document.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 195, clientY: 92 }));
  });
  await act(async () => {
    document.dispatchEvent(new window.MouseEvent("mouseup", { bubbles: true, button: 0, clientX: 195, clientY: 92 }));
  });
  await settle();

  assert.deepEqual(resume()?.skills.items, [{ ...languages, items: [b, c, a, ...rest] }, frameworks, ...others], "the drag didn't move the skill inside its own category only");
  assert.deepEqual(
    skillsLines(container),
    [{ ...languages, items: [b, c, a, ...rest] }, frameworks, ...others].map((category) => `${category.label}: ${category.items.map((skill) => skill.text).join(", ")}`),
    "the preview didn't keep the categories in place with only the dragged skill moved",
  );
  const announced = [...document.querySelectorAll('[id^="DndLiveRegion"][aria-live]')].map((region) => region.textContent ?? "");
  assert.ok(!announced.some((text) => text.includes("category")), `a category drag was announced: ${announced.join(" | ")}`);
  // Also runs out dnd-kit's 50ms timer that stops blocking clicks after a drag, so later tests can click.
  await wait(AUTOSAVE_DELAY_MS);
  await unmount();
});

// The text of the preview's skills line for the category labelled `label`, or undefined when there is none.
const skillsLine = (container: HTMLElement, label: string) => {
  const preview = container.querySelector('section[aria-label="Preview"]');
  assert.ok(preview, "the frame has no Preview pane");
  return [...preview.querySelectorAll("p")].map((line) => textOf(line)).find((text) => text.startsWith(`${label}:`));
};

test("adding a skill and typing it stores it, shows it on the category's preview line and autosaves it", async () => {
  const { container, resume, unmount } = await renderFrame();
  const card = skillsCard(container);
  const [first, tools] = [resume()?.skills.items[0], resume()?.skills.items.at(-1)];
  assert.ok(first && tools, "the design has no skill categories");
  const before = tools.items.map((skill) => skill.text).join(", ");
  assert.equal(skillsLine(container, tools.label), `${tools.label}: ${before}`, "the preview doesn't show the category's line");
  const button = card.querySelector(`button[aria-label="Add skill to ${tools.label}"]`);
  assert.ok(button instanceof window.HTMLButtonElement, "the last category has no Add skill button");

  await act(async () => button.click());
  await settle();

  const added = resume()?.skills.items.at(-1)?.items.at(-1);
  assert.ok(added, "no skill was added");
  assert.deepEqual(resume()?.skills.items.at(-1)?.items, [...tools.items, { id: added.id, text: "" }], "the store didn't append an empty skill");
  assert.deepEqual(resume()?.skills.items[0], first, "adding a skill changed another category");
  assert.equal(skillsLine(container, tools.label), `${tools.label}: ${before}`, "the preview shows the empty skill");
  const input = card.querySelector(`input[aria-label="${tools.label} skill ${tools.items.length + 1}"]`);
  assert.ok(input instanceof window.HTMLInputElement, "the Skills card has no input for the new skill");

  await typeInto(input, "Docker");
  await settle();
  assert.equal(resume()?.skills.items.at(-1)?.items.at(-1)?.text, "Docker", "the store didn't set the new skill's text");
  assert.equal(skillsLine(container, tools.label), `${tools.label}: ${before}, Docker`, "the preview line didn't follow the new skill");

  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { skills: { items: { items: { text: string }[] }[] } } | null;
  assert.ok(saved, "nothing was saved");
  assert.equal(saved.skills.items.at(-1)?.items.at(-1)?.text, "Docker", "the new skill wasn't autosaved");
  await unmount();
});

test("clicking a category's \"+ Add\" shows a new empty chip and focuses it", async () => {
  const { container, resume, unmount } = await renderFrame();
  const card = skillsCard(container);
  const languages = resume()?.skills.items[0];
  assert.ok(languages, "the design has no skill categories");
  const button = card.querySelector(`button[aria-label="Add skill to ${languages.label}"]`);
  assert.ok(button instanceof window.HTMLButtonElement, "the first category has no Add skill button");

  await act(async () => button.click());
  await settle();

  const input = card.querySelector(`input[aria-label="${languages.label} skill ${languages.items.length + 1}"]`);
  assert.ok(input instanceof window.HTMLInputElement, "the Skills card has no input for the new skill");
  assert.equal(input.value, "", "the new chip isn't empty");
  assert.ok(document.activeElement === input, "focus isn't on the new chip");
  await unmount();
});

test("editing a skill stores it on that skill only, updates the category's preview line and autosaves it", async () => {
  const { container, resume, unmount } = await renderFrame();
  const card = skillsCard(container);
  const [languages, ...others] = resume()?.skills.items ?? [];
  assert.ok(languages && languages.items.length >= 2, "the first category has fewer than two skills");
  const input = card.querySelector(`input[aria-label="${languages.label} skill 2"]`);
  assert.ok(input instanceof window.HTMLInputElement, "the Skills card has no input for the first category's second skill");

  await typeInto(input, "Rust");
  await settle();
  const edited = languages.items.map((skill, index) => (index === 1 ? { ...skill, text: "Rust" } : skill));
  assert.deepEqual(resume()?.skills.items, [{ ...languages, items: edited }, ...others], "the store didn't change only that skill");
  assert.equal(
    skillsLine(container, languages.label),
    `${languages.label}: ${edited.map((skill) => skill.text).join(", ")}`,
    "the preview line didn't follow the edit",
  );

  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { skills: { items: { items: { text: string }[] }[] } } | null;
  assert.ok(saved, "nothing was saved");
  assert.equal(saved.skills.items[0]?.items[1]?.text, "Rust", "the edit wasn't autosaved");
  await unmount();
});

test("removing a skill takes it out of the Skills card, the category's preview line and the autosaved resume", async () => {
  const { container, resume, unmount } = await renderFrame();
  const card = skillsCard(container);
  const [languages, ...others] = resume()?.skills.items ?? [];
  assert.ok(languages && languages.items.length >= 2, "the first category has fewer than two skills");
  const removed = languages.items[0];
  const button = card.querySelector(`button[aria-label="Remove ${removed.text} from ${languages.label}"]`);
  assert.ok(button instanceof window.HTMLButtonElement, "the first skill has no remove button");

  await act(async () => button.click());
  await settle();

  const kept = languages.items.slice(1);
  assert.deepEqual(resume()?.skills.items, [{ ...languages, items: kept }, ...others], "the store didn't drop only that skill");
  assert.ok(
    card.querySelector(`button[aria-label="Remove ${removed.text} from ${languages.label}"]`) === null,
    "the Skills card still shows the removed skill",
  );
  assert.equal(
    skillsLine(container, languages.label),
    `${languages.label}: ${kept.map((skill) => skill.text).join(", ")}`,
    "the preview line still shows the removed skill",
  );

  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { skills: { items: { items: { id: string }[] }[] } } | null;
  assert.ok(saved, "nothing was saved");
  assert.deepEqual(
    saved.skills.items[0]?.items.map((skill) => skill.id),
    kept.map((skill) => skill.id),
    "the removal wasn't autosaved",
  );
  await unmount();
});

// The texts of the lines in the preview's Skills section, in order.
const skillsLines = (container: HTMLElement) => {
  const preview = container.querySelector('section[aria-label="Preview"]');
  assert.ok(preview, "the frame has no Preview pane");
  return [...preview.querySelectorAll("section")]
    .filter((section) => textOf(section.querySelector("h2")) === "Skills")
    .flatMap((section) => [...section.querySelectorAll("p")].map((line) => textOf(line)));
};

test("a new category is left out of the preview until it has a skill", async () => {
  const { container, unmount } = await renderFrame();
  const card = skillsCard(container);
  const before = skillsLines(container);
  assert.equal(before.length, 3, "the preview doesn't show the design's three skill lines");
  const addCategory = [...card.querySelectorAll("button")].find((candidate) => textOf(candidate) === "Add category");
  assert.ok(addCategory, "the Skills card has no Add category button");

  await act(async () => addCategory.click());
  await settle();
  assert.deepEqual(skillsLines(container), before, "the preview shows the new category with no label and no skills");

  const category = card.querySelector('input[aria-label="Category 4 label"]')?.closest("li");
  assert.ok(category, "the Skills card has no fourth category");
  const addSkill = category.querySelector('button[aria-label^="Add skill to "]');
  assert.ok(addSkill instanceof window.HTMLButtonElement, "the new category has no Add skill button");
  await act(async () => addSkill.click());
  await settle();
  assert.deepEqual(skillsLines(container), before, "the preview shows the new category with only a blank skill");

  const input = category.querySelector('input[aria-label$=" skill 1"]');
  assert.ok(input instanceof window.HTMLInputElement, "the new category has no skill input");
  await typeInto(input, "Figma");
  await settle();
  assert.deepEqual(skillsLines(container), [...before, "Figma"], "the preview doesn't show the new category once it has a skill");
  await unmount();
});

test("typing Markdown in the Summary field stores it, shows it formatted in the preview and autosaves it", async () => {
  const { container, resume, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  const label = [...editor.querySelectorAll("label")].find((candidate) => textOf(candidate) === "Summary");
  assert.ok(label, 'the Editor pane has no "Summary" label');
  const field = label.control;
  assert.ok(field instanceof window.HTMLTextAreaElement, `the "Summary" label isn't tied to a textarea`);
  const preview = container.querySelector('section[aria-label="Preview"]');
  assert.ok(preview, "the frame has no Preview pane");

  await typeIntoTextArea(field, "**Led** a *team*");
  await settle();
  assert.equal(resume()?.summary.text, "**Led** a *team*", "the typed summary wasn't stored");
  assert.equal(field.value, "**Led** a *team*", "the field didn't show the typed summary");
  assert.ok(
    [...preview.querySelectorAll("strong")].some((element) => textOf(element) === "Led"),
    "the preview didn't show **Led** in bold",
  );
  assert.ok(
    [...preview.querySelectorAll("em")].some((element) => textOf(element) === "team"),
    "the preview didn't show *team* in italics",
  );
  assert.doesNotMatch(textOf(preview), /\*\*Led\*\*/, "the preview showed the Markdown's asterisks");

  await wait(AUTOSAVE_DELAY_MS);
  const saved = ResumeSchema.safeParse(savedResume());
  assert.ok(saved.success, "nothing valid was saved");
  assert.equal(saved.data.summary.text, "**Led** a *team*", "the typed summary wasn't autosaved");
  await unmount();
});

test("emptying the Summary field, or leaving only spaces in it, hides the Summary section in the preview", async () => {
  const { container, unmount } = await renderFrame();
  const editor = container.querySelector('section[aria-label="Editor"]');
  assert.ok(editor, "the frame has no Editor pane");
  const label = [...editor.querySelectorAll("label")].find((candidate) => textOf(candidate) === "Summary");
  assert.ok(label, 'the Editor pane has no "Summary" label');
  const field = label.control;
  assert.ok(field instanceof window.HTMLTextAreaElement, `the "Summary" label isn't tied to a textarea`);
  const preview = container.querySelector('section[aria-label="Preview"]');
  assert.ok(preview, "the frame has no Preview pane");
  const previewHeadings = () => [...preview.querySelectorAll("h2")].map((heading) => textOf(heading));
  assert.ok(previewHeadings().includes("Summary"), "the preview didn't show the example's Summary section");

  await typeIntoTextArea(field, "");
  await settle();
  assert.ok(!previewHeadings().includes("Summary"), "the preview still showed the Summary section with an empty summary");

  await typeIntoTextArea(field, "   ");
  await settle();
  assert.ok(!previewHeadings().includes("Summary"), "the preview showed the Summary section with a summary of only spaces");

  await typeIntoTextArea(field, "Led a team");
  await settle();
  assert.ok(previewHeadings().includes("Summary"), "the preview didn't show the Summary section again once text was typed");
  await unmount();
});

for (const [key, title] of [
  ["summary", "Summary"],
  ["education", "Education"],
  ["experience", "Experience"],
  ["skills", "Skills"],
  ["references", "References"],
] as const) {
  test(`switching ${title} off hides it in the preview and autosaves it, and switching it on shows it again`, async () => {
    const { container, resume, unmount } = await renderFrame();
    const preview = container.querySelector('section[aria-label="Preview"]');
    assert.ok(preview, "the frame has no Preview pane");
    const previewHeadings = () => [...preview.querySelectorAll("h2")].map((heading) => textOf(heading));
    assert.ok(previewHeadings().includes(title), `the preview didn't show the example's ${title} section`);
    const toggle = editorCard(container, title).querySelector(`[role="switch"][aria-label="Show ${title}"]`);
    assert.ok(toggle instanceof window.HTMLElement, `the ${title} card has no "Show ${title}" switch`);

    await act(async () => toggle.click());
    await settle();
    assert.ok(!previewHeadings().includes(title), `the preview still showed the hidden ${title} section`);
    assert.equal(resume()?.[key].visible, false, `switching ${title} off didn't change the store`);
    await wait(AUTOSAVE_DELAY_MS);
    const saved = ResumeSchema.safeParse(savedResume());
    assert.ok(saved.success, "nothing valid was saved");
    assert.equal(saved.data[key].visible, false, `hiding ${title} wasn't autosaved`);

    await act(async () => toggle.click());
    await settle();
    assert.ok(previewHeadings().includes(title), `the preview didn't show the ${title} section again`);
    await wait(AUTOSAVE_DELAY_MS);
    const resaved = ResumeSchema.safeParse(savedResume());
    assert.ok(resaved.success, "nothing valid was saved");
    assert.equal(resaved.data[key].visible, true, `showing ${title} again wasn't autosaved`);
    await unmount();
  });

  test(`after a reload, a hidden ${title} stays hidden: its switch is off, its card dimmed and the preview leaves it out`, async () => {
    const first = await renderFrame();
    const firstToggle = editorCard(first.container, title).querySelector(`[role="switch"][aria-label="Show ${title}"]`);
    assert.ok(firstToggle instanceof window.HTMLElement, `the ${title} card has no "Show ${title}" switch`);
    await act(async () => firstToggle.click());
    await wait(AUTOSAVE_DELAY_MS);
    await first.unmount();

    const { container, unmount } = await renderFrame();
    const card = editorCard(container, title);
    const toggle = card.querySelector(`[role="switch"][aria-label="Show ${title}"]`);
    assert.equal(toggle?.getAttribute("aria-checked"), "false", `the ${title} switch showed as on after a reload`);
    assert.ok(card.querySelector(".opacity-60"), `the hidden ${title} card wasn't dimmed after a reload`);
    const preview = container.querySelector('section[aria-label="Preview"]');
    assert.ok(preview, "the frame has no Preview pane");
    const headings = [...preview.querySelectorAll("h2")].map((heading) => textOf(heading));
    assert.ok(!headings.includes(title), `the preview showed the hidden ${title} section after a reload`);
    await unmount();
  });

  test(`the "Show ${title}" switch is a named, focusable button in the tab order whose state follows the store`, async () => {
    const { container, resume, unmount } = await renderFrame();
    const toggle = editorCard(container, title).querySelector('[role="switch"]');
    assert.ok(toggle instanceof window.HTMLButtonElement, `the ${title} card's switch isn't a native button, so Enter and Space don't operate it`);
    assert.equal(toggle.getAttribute("aria-label"), `Show ${title}`, `the ${title} switch has the wrong accessible name`);
    assert.equal(toggle.type, "button", `the ${title} switch isn't type="button"`);
    assert.ok(!toggle.disabled && toggle.tabIndex >= 0, `the ${title} switch is out of the tab order`);
    toggle.focus();
    assert.ok(document.activeElement === toggle, `the ${title} switch can't take focus`);

    // jsdom doesn't turn Enter/Space on a focused button into a click, so click stands in for the key press.
    await act(async () => toggle.click());
    assert.equal(toggle.getAttribute("aria-checked"), "false", `the ${title} switch didn't show as off`);
    assert.equal(resume()?.[key].visible, false, `the ${title} switch didn't change the store`);
    await act(async () => toggle.click());
    assert.equal(toggle.getAttribute("aria-checked"), "true", `the ${title} switch didn't show as on again`);
    assert.ok(document.activeElement === toggle, `toggling ${title} moved focus off its switch`);
    await unmount();
  });
}

test('switching References off hides the "available upon request" line, and switching it on shows it again', async () => {
  const { container, resume, unmount } = await renderFrame();
  const card = editorCard(container, "References");
  const onRequest = [...card.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find(
    (radio) => textOf(radio) === '"Available upon request"',
  );
  assert.ok(onRequest, 'the References card has no "Available upon request" option');
  const toggle = card.querySelector('[role="switch"][aria-label="Show References"]');
  assert.ok(toggle instanceof window.HTMLElement, 'the References card has no "Show References" switch');
  const preview = container.querySelector('section[aria-label="Preview"]');
  assert.ok(preview, "the frame has no Preview pane");
  const line = "References available upon request.";
  const previewLines = () => [...preview.querySelectorAll("p")].map((paragraph) => textOf(paragraph));

  await act(async () => onRequest.click());
  await settle();
  assert.equal(resume()?.references.mode, "onRequest", "the picked mode wasn't stored");
  assert.ok(previewLines().includes(line), "the preview didn't show the on-request line");

  await act(async () => toggle.click());
  await settle();
  assert.ok(!previewLines().includes(line), "the preview still showed the on-request line for hidden References");

  await act(async () => toggle.click());
  await settle();
  assert.ok(previewLines().includes(line), "the preview didn't show the on-request line again");
  await unmount();
});

test("a hidden Summary's field stays editable and its card content is dimmed", async () => {
  const { container, resume, unmount } = await renderFrame();
  const card = editorCard(container, "Summary");
  const toggle = card.querySelector('[role="switch"][aria-label="Show Summary"]');
  assert.ok(toggle instanceof window.HTMLElement, 'the Summary card has no "Show Summary" switch');
  const field = card.querySelector("textarea");
  assert.ok(field, "the Summary card has no textarea");
  assert.ok(!field.closest(".opacity-60"), "the shown Summary's field is dimmed");

  await act(async () => toggle.click());
  await settle();
  assert.ok(field.closest(".opacity-60"), "the hidden Summary's field isn't dimmed");
  assert.ok(!toggle.closest(".opacity-60"), "the hidden Summary's switch is dimmed");
  assert.ok(!field.disabled && !field.closest("[inert], [aria-disabled]"), "the hidden Summary's field isn't editable");
  await typeIntoTextArea(field, "Typed while hidden");
  await settle();
  assert.equal(resume()?.summary.text, "Typed while hidden", "typing in the hidden Summary didn't update the store");
  await unmount();
});

test("after a reload, the Summary field shows the summary typed before it, Markdown and line breaks as typed", async () => {
  const summaryField = (container: HTMLElement) => {
    const editor = container.querySelector('section[aria-label="Editor"]');
    assert.ok(editor, "the frame has no Editor pane");
    const label = [...editor.querySelectorAll("label")].find((candidate) => textOf(candidate) === "Summary");
    assert.ok(label, 'the Editor pane has no "Summary" label');
    const field = label.control;
    assert.ok(field instanceof window.HTMLTextAreaElement, `the "Summary" label isn't tied to a textarea`);
    return field;
  };
  const typed = "**Led** a *team* of five.\nShipped the builder.";

  const first = await renderFrame();
  await typeIntoTextArea(summaryField(first.container), typed);
  await wait(AUTOSAVE_DELAY_MS);
  await first.unmount();

  const { container, unmount } = await renderFrame();
  assert.equal(summaryField(container).value, typed, "the Summary field didn't show the saved summary after a reload");
  await unmount();
});

test("the Editor pane opens with a heading only screen readers get", async () => {
  const { container, unmount } = await renderFrame();
  const heading = container.querySelector('section[aria-label="Editor"]')?.firstElementChild;
  assert.ok(heading, "the Editor pane is empty");
  assert.equal(heading.tagName, "H1");
  assert.equal(textOf(heading), "Resume editor");
  assert.ok(heading.classList.contains("sr-only"), "the heading shows on screen, which the design doesn't");
  await unmount();
});

// The labels of the section rail's items marked as the current section.
const railCurrent = (container: HTMLElement) => {
  const rail = container.querySelector('nav[aria-label="Sections"]');
  assert.ok(rail, "the frame has no section rail");
  return [...rail.querySelectorAll('button[aria-current="true"]')].map((button) => textOf(button));
};

// Focuses the first field or button in the Editor pane's card titled `title`, as tabbing into it would.
const focusInCard = async (container: HTMLElement, title: string) => {
  const control = editorCard(container, title).querySelector<HTMLElement>("input, textarea, button");
  assert.ok(control, `the ${title} card has no field or button`);
  await act(async () => control.focus());
};

test("the section rail marks Header as the current section when the builder opens", async () => {
  const { container, unmount } = await renderFrame();
  assert.deepEqual(railCurrent(container), ["Header"]);
  await unmount();
});

test("focusing a field in an editor card marks that card's section, and only it, as current in the rail", async () => {
  const { container, unmount } = await renderFrame();
  await focusInCard(container, "Experience");
  assert.deepEqual(railCurrent(container), ["Experience"], "focus in the Experience card didn't mark Experience");
  await focusInCard(container, "References");
  assert.deepEqual(railCurrent(container), ["References"], "focus in the References card didn't mark References");
  await focusInCard(container, "Style · Accent colour");
  assert.deepEqual(railCurrent(container), ["Style"], "focus in the Style card didn't mark Style");
  await unmount();
});

test("the rail follows focus into a section card after the sections are reordered", async () => {
  const { container, setSettings, unmount } = await renderFrame();
  await setSettings({ sectionOrder: ["skills", "experience", "summary", "education"] });
  await settle();
  await focusInCard(container, "Skills");
  assert.deepEqual(railCurrent(container), ["Skills"], "focus in the moved Skills card didn't mark Skills");
  await focusInCard(container, "Summary");
  assert.deepEqual(railCurrent(container), ["Summary"], "focus in the moved Summary card didn't mark Summary");
  await unmount();
});

// The Editor and Preview panes, and the Edit and Preview tabs that switch between them below the lg breakpoint.
const tabbedPanes = (container: HTMLElement) => {
  const editor = container.querySelector<HTMLElement>('section[aria-label="Editor"]');
  const preview = container.querySelector<HTMLElement>('section[aria-label="Preview"]');
  const list = container.querySelector<HTMLElement>('[role="tablist"]');
  const [editTab, previewTab] = [...container.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  assert.ok(editor && preview, "the frame has no Editor or Preview pane");
  assert.ok(list && editTab && previewTab, "the frame has no Edit and Preview tabs");
  return { editor, preview, list, editTab, previewTab };
};

// Whether `pane` is hidden below the lg breakpoint, as the inactive tab's pane is.
const hiddenOnSmallScreens = (pane: HTMLElement) => pane.classList.contains("max-lg:invisible");

// Clicks the section rail's item labelled `label`, with scrollIntoView() mocked, as jsdom has none.
// Returns the elements it was called on.
const clickRail = async (container: HTMLElement, label: string) => {
  const button = [...container.querySelectorAll<HTMLButtonElement>('nav[aria-label="Sections"] button')].find(
    (candidate) => textOf(candidate) === label,
  );
  assert.ok(button, `the section rail has no ${label} item`);
  const scrollIntoView = mock.fn(function (this: Element) {});
  window.HTMLElement.prototype.scrollIntoView = scrollIntoView;
  try {
    await act(async () => button.click());
  } finally {
    delete (window.HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView;
  }
  return scrollIntoView.mock.calls.map((call) => call.this);
};

// Checks that a rail click on `label` scrolled the card titled `title` into view, focused inside it and marked it current.
const assertJumpedTo = (container: HTMLElement, scrolled: unknown[], label: string, title: string) => {
  const card = editorCard(container, title);
  assert.equal(scrolled.length, 1, `clicking ${label} scrolled ${scrolled.length} times`);
  assert.ok(scrolled[0] === card, `clicking ${label} didn't scroll the ${title} card into view`);
  assert.ok(card.contains(document.activeElement), `clicking ${label} didn't move focus into the ${title} card`);
  // Focus goes to the card's content, never a drag handle, which Space would pick up.
  const titleRow = card.querySelector("h2")?.parentElement;
  assert.ok(!titleRow?.contains(document.activeElement), `clicking ${label} focused the ${title} card's title row`);
  const focusedName = document.activeElement?.getAttribute("aria-label") ?? "";
  assert.ok(!focusedName.startsWith("Drag "), `clicking ${label} focused the drag handle "${focusedName}"`);
  assert.deepEqual(railCurrent(container), [label], `clicking ${label} didn't mark it current`);
};

test("clicking a section in the rail scrolls its card into view, focuses it and marks it current", async () => {
  const { container, unmount } = await renderFrame();
  assertJumpedTo(container, await clickRail(container, "Experience"), "Experience", "Experience");
  // With every entry collapsed the card has no field, so focus goes to the first entry's Expand button.
  const focusedName = document.activeElement?.getAttribute("aria-label");
  assert.equal(focusedName, "Expand Northwind Labs · Senior Frontend Engineer", "clicking Experience focused the wrong control");
  assertJumpedTo(container, await clickRail(container, "References"), "References", "References");
  assertJumpedTo(container, await clickRail(container, "Style"), "Style", "Style · Accent colour");
  assertJumpedTo(container, await clickRail(container, "Header"), "Header", "Header");
  // A card scrolled to the top keeps the pane's padding above its title.
  assert.ok(tabbedPanes(container).editor.classList.contains("scroll-pt-6"), "the Editor pane has no scroll padding");
  await unmount();
});

test("clicking Experience in the rail with a later entry open focuses the first entry, not the open one's field", async () => {
  const { container, unmount } = await renderFrame();
  const expanders = [...editorCard(container, "Experience").querySelectorAll<HTMLButtonElement>('button[aria-label^="Expand "]')];
  assert.ok(expanders.length > 1, "the Experience card needs two entries or more");
  const last = expanders.at(-1);
  assert.ok(last);
  await act(async () => last.click());
  await settle();

  assertJumpedTo(container, await clickRail(container, "Experience"), "Experience", "Experience");
  const focusedName = document.activeElement?.getAttribute("aria-label");
  assert.equal(focusedName, "Expand Northwind Labs · Senior Frontend Engineer", "the rail didn't focus the first entry");
  await unmount();
});

test("clicking References in the rail in on-request mode focuses the checked mode radio", async () => {
  const { container, unmount } = await renderFrame();
  const onRequest = [...editorCard(container, "References").querySelectorAll<HTMLButtonElement>('[role="radio"]')].find(
    (radio) => textOf(radio) === '"Available upon request"',
  );
  assert.ok(onRequest, 'the References card has no "Available upon request" option');
  await act(async () => onRequest.click());
  await settle();

  assertJumpedTo(container, await clickRail(container, "References"), "References", "References");
  assert.ok(document.activeElement === onRequest, "the rail didn't focus the checked radio");
  await unmount();
});

test("the rail jumps to a section card after the sections are reordered", async () => {
  const { container, setSettings, unmount } = await renderFrame();
  await setSettings({ sectionOrder: ["skills", "experience", "summary", "education"] });
  await settle();
  assertJumpedTo(container, await clickRail(container, "Summary"), "Summary", "Summary");
  await unmount();
});

test("below the lg breakpoint, clicking a section in the rail with Preview selected switches to Edit and jumps to it", async () => {
  const { container, unmount } = await renderFrame();
  const { editor, editTab, previewTab } = tabbedPanes(container);
  await act(async () => previewTab.click());
  assert.ok(hiddenOnSmallScreens(editor), "the Editor pane shows with the Preview tab selected");

  const scrolled = await clickRail(container, "Skills");
  assert.equal(editTab.getAttribute("aria-selected"), "true", "the rail click didn't select the Edit tab");
  assert.ok(!hiddenOnSmallScreens(editor), "the Editor pane is hidden after the rail click");
  assertJumpedTo(container, scrolled, "Skills", "Skills");
  await unmount();
});

test("below the lg breakpoint, Edit and Preview tabs show in place of the split panes, Edit first", async () => {
  const { container, unmount } = await renderFrame();
  const { editor, preview, list, editTab, previewTab } = tabbedPanes(container);
  assert.ok(list.classList.contains("lg:hidden"), "the tabs show at desktop widths, where both panes do");
  assert.ok(list.classList.contains("print:hidden"), "the tabs print");
  assert.ok(container.querySelector("main")?.contains(list), "the tabs are outside <main>");
  for (const [tab, pane] of [
    [editTab, editor],
    [previewTab, preview],
  ] as const) {
    assert.equal(pane.getAttribute("role"), "tabpanel");
    assert.equal(tab.getAttribute("aria-controls"), pane.id, `${textOf(tab)} doesn't control its pane`);
    // The hidden pane stays laid out, so Paged.js can still measure the preview.
    assert.ok(!pane.hidden && !pane.classList.contains("hidden"), `the ${textOf(tab)} pane uses display: none`);
  }
  assert.equal(editTab.getAttribute("aria-selected"), "true");
  assert.ok(!hiddenOnSmallScreens(editor), "the Editor pane is hidden with the Edit tab selected");
  assert.ok(hiddenOnSmallScreens(preview), "the Preview pane shows with the Edit tab selected");
  assert.ok(preview.classList.contains("print:visible"), "the Preview pane doesn't print with the Edit tab selected");
  await unmount();
});

test("the Preview tab shows the preview and hides the editor, which keeps its edits", async () => {
  const { container, unmount, type } = await renderFrame();
  await type("Ada Tabbed");
  const { editor, preview, editTab, previewTab } = tabbedPanes(container);
  const fullNameInput = editor.querySelector("input");
  await act(async () => previewTab.click());
  assert.equal(previewTab.getAttribute("aria-selected"), "true");
  assert.equal(editTab.getAttribute("aria-selected"), "false");
  assert.ok(hiddenOnSmallScreens(editor), "the Editor pane shows with the Preview tab selected");
  assert.ok(!hiddenOnSmallScreens(preview), "the Preview pane is hidden with the Preview tab selected");
  await act(async () => editTab.click());
  assert.ok(!hiddenOnSmallScreens(editor), "the Editor pane is hidden after going back to Edit");
  assert.ok(editor.querySelector("input") === fullNameInput, "the editor was remounted on switching tabs");
  assert.match(textOf(preview), /Ada Tabbed/, "the preview lost the edit");
  await unmount();
});

test("going to Preview and back by click keeps the editor's scroll position and refocuses its last field", async () => {
  const { container, unmount } = await renderFrame();
  const { editor, editTab, previewTab } = tabbedPanes(container);
  const fullNameInput = editor.querySelector("input");
  assert.ok(fullNameInput, "the editor has no field");
  fullNameInput.focus();
  editor.scrollTop = 240;
  await act(async () => previewTab.click());
  // A browser blurs the field as its pane goes invisible, and the click focuses the tab.
  await act(async () => editTab.focus());
  // jsdom never scrolls on focus(), so check the field is focused without scrolling the editor.
  const focus = mock.method(window.HTMLElement.prototype, "focus");
  await act(async () => editTab.click());
  const refocus = focus.mock.calls.find((call) => call.this === fullNameInput);
  focus.mock.restore();
  assert.deepEqual(refocus?.arguments, [{ preventScroll: true }], "refocusing the field scrolls the editor to it");
  assert.equal(editor.scrollTop, 240, "the editor's scroll position was reset");
  assert.ok(document.activeElement === fullNameInput, "the editor's last focused field didn't get focus back");
  await unmount();
});

test("clicking the Edit tab while it is selected leaves focus on the tab", async () => {
  const { container, unmount } = await renderFrame();
  const { editor, editTab } = tabbedPanes(container);
  editor.querySelector("input")?.focus();
  await act(async () => editTab.focus());
  await act(async () => editTab.click());
  assert.equal(editTab.getAttribute("aria-selected"), "true");
  assert.ok(document.activeElement === editTab, "clicking the selected tab moved focus into the editor");
  await unmount();
});

test("going back to Edit with the arrow keys leaves focus on the Edit tab", async () => {
  const { container, unmount } = await renderFrame();
  const { editor, editTab, previewTab } = tabbedPanes(container);
  editor.querySelector("input")?.focus();
  await act(async () => previewTab.click());
  await act(async () => previewTab.focus());
  await act(async () => {
    previewTab.dispatchEvent(new window.KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: "ArrowLeft" }));
  });
  assert.equal(editTab.getAttribute("aria-selected"), "true");
  assert.ok(document.activeElement === editTab, "arrow-key navigation moved focus out of the tablist");
  await unmount();
});

test("edits made on the Edit tab are split into pages while the preview is hidden, ready when Preview opens", async () => {
  pageCount = 3;
  const { container, type, unmount } = await renderFrame();
  const { preview, previewTab } = tabbedPanes(container);
  const pagesIn = (pane: HTMLElement) => pane.querySelectorAll('[role="article"]').length;
  assert.equal(pagesIn(preview), 3);

  pageCount = 2;
  await type("Ada Paged");
  await wait(300);
  assert.ok(hiddenOnSmallScreens(preview), "the Preview pane shows with the Edit tab selected");
  assert.equal(pagesIn(preview), 2, "the hidden preview wasn't split again after the edit");
  const calls = (Previewer.prototype.preview as unknown as Mock<Previewer["preview"]>).mock.calls;
  assert.match(textOf(calls.at(-1)?.arguments[0] ?? null), /Ada Paged/, "the split didn't use the latest edit");

  await act(async () => previewTab.click());
  assert.ok(!hiddenOnSmallScreens(preview), "the Preview pane is hidden with the Preview tab selected");
  assert.equal(pagesIn(preview), 2);
  assert.equal(counter(container), "Page 1 of 2");
  await unmount();
});

test("below the lg breakpoint, the hidden pane covers the shown pane's box, not the tabs above it", async () => {
  const { container, unmount } = await renderFrame();
  const { editor, preview, list } = tabbedPanes(container);
  // The hidden pane is `absolute inset-0`, so it fills its nearest `relative` ancestor. Were the
  // tabs inside it, the hidden editor would be a tab bar taller and lose scroll on the way back.
  const box = editor.parentElement?.closest<HTMLElement>(".relative");
  assert.ok(box, "the panes have no positioned ancestor");
  assert.ok(preview.parentElement?.closest(".relative") === box, "the panes are positioned against different boxes");
  assert.ok(!box.contains(list), "the panes' positioned box also holds the tabs");
  await unmount();
});

test("absolutely positioned content, like the cards' sr-only live regions, is positioned within its own pane", async () => {
  const { container, unmount } = await renderFrame();
  const { editor, preview } = tabbedPanes(container);
  // A pane's scroll box only clips what is positioned within it. Anything positioned against a box
  // outside the pane stretches the page instead, which scrolled the whole builder out of the viewport.
  for (const pane of [editor, preview]) {
    const name = pane.getAttribute("aria-label");
    const overlays = [...pane.querySelectorAll<HTMLElement>(".sr-only, .absolute")];
    if (pane === editor) assert.ok(overlays.length > 0, "the Editor pane has no sr-only text to check");
    for (const overlay of overlays) {
      const box = overlay.parentElement?.closest(".relative, .absolute, .fixed, .sticky");
      assert.ok(box && pane.contains(box), `${overlay.tagName} "${textOf(overlay)}" is positioned outside the ${name} pane`);
    }
  }
  await unmount();
});

test("at desktop widths, both panes show side by side whichever tab was last selected", async () => {
  const { container, unmount } = await renderFrame();
  const { editor, preview, list, editTab, previewTab } = tabbedPanes(container);
  assert.ok(list.classList.contains("lg:hidden"), "the tabs show at desktop widths");
  for (const tab of [previewTab, editTab]) {
    await act(async () => tab.click());
    for (const pane of [editor, preview]) {
      // Hiding a pane is scoped below lg (or to print), so widening the window restores the split.
      const hiding = ["invisible", "hidden", "absolute", "lg:invisible", "lg:hidden", "lg:absolute"].filter((name) =>
        pane.classList.contains(name),
      );
      assert.deepEqual(hiding, [], `the ${pane.getAttribute("aria-label")} pane is hidden at desktop widths with ${textOf(tab)} selected`);
      assert.ok(!pane.hidden && !pane.inert, `the ${pane.getAttribute("aria-label")} pane is hidden or inert with ${textOf(tab)} selected`);
    }
    assert.ok(editor.classList.contains("w-150"), `the Editor pane loses its desktop width with ${textOf(tab)} selected`);
  }
  await unmount();
});

test("the builder page's headings run Resume editor, a card each, then the resume's name and its sections", async () => {
  // A split that never ends, so the preview shows the unsplit resume: the mocked pages are empty.
  mock.method(Previewer.prototype, "preview", () => new Promise(() => {}));
  const { container, unmount } = await renderFrame();
  // Both h1s are kept by decision: the resume's name heads its own printed document.
  const headings = [...container.querySelectorAll("h1, h2, h3, h4, h5, h6")].filter((heading) => !heading.closest("dialog:not([open]), .hidden"));
  assert.deepEqual(
    headings.map((heading) => [heading.tagName, textOf(heading)]),
    [
      ["H1", "Resume editor"],
      ["H2", "Header"],
      ["H2", "Summary"],
      ["H2", "Education"],
      ["H2", "Experience"],
      ["H2", "Skills"],
      ["H2", "References"],
      ["H2", "Style · Accent colour"],
      ["H1", "Alex Rivera"],
      ["H2", "Summary"],
      ["H2", "Education"],
      ["H2", "Experience"],
      ["H2", "Skills"],
      ["H2", "References"],
    ],
  );
  await unmount();
});

test("on a first visit, with nothing written yet, the header says the resume is not saved yet", async () => {
  const { container, unmount } = await renderFrame();
  const header = container.querySelector("header");
  assert.match(textOf(header), /Not saved yet/);
  assert.doesNotMatch(textOf(header), /Saved to this browser/);
  assert.equal(header?.querySelector(".lucide-check"), null, "the unsaved status has a check icon");
  await unmount();
});

test("when a saved resume is restored, the header says it is saved to this browser", async () => {
  localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify({ state: { resume: createEmptyResume() }, version: RESUME_STORE_VERSION }));
  const { container, unmount } = await renderFrame();
  const header = textOf(container.querySelector("header"));
  assert.match(header, /Saved to this browser/);
  assert.doesNotMatch(header, /Not saved/);
  await unmount();
});

test("below the lg breakpoint, the header stacks brand and a short Saved pill over five equal action buttons", async () => {
  localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify({ state: { resume: createEmptyResume() }, version: RESUME_STORE_VERSION }));
  const { container, unmount } = await renderFrame();
  const header = container.querySelector("header");
  assert.ok(header, "the frame has no header");
  for (const name of ["max-lg:grid", "max-lg:grid-cols-5", "flex", "h-16", "print:hidden"]) {
    assert.ok(header.classList.contains(name), `the header lacks ${name}`);
  }
  // Short mobile labels hide the rest of the full label, so each control keeps its full name.
  const shown = (element: Element) => {
    const copy = element.cloneNode(true) as Element;
    for (const hidden of copy.querySelectorAll('[class~="max-lg:hidden"]')) hidden.remove();
    return textOf(copy);
  };
  // In a flex row each child is its own item, so a label split over several children gets the gap between its words.
  const labelParts = (element: Element) =>
    [...element.childNodes].filter((node) => node.nodeName.toLowerCase() !== "svg" && node.textContent?.trim()).length;
  const status = [...header.querySelectorAll("p")].find((p) => textOf(p) === "Saved to this browser");
  assert.ok(status, "no Saved to this browser status");
  assert.equal(shown(status), "Saved", "the status isn't shortened to Saved below lg");
  assert.ok(status.classList.contains("max-lg:rounded-full"), "the status isn't a pill below lg");
  assert.equal(labelParts(status), 1, "the status's text is split over several flex items");
  const actions = [...header.querySelectorAll("button")].filter((b) => b.classList.contains("max-lg:row-start-2"));
  assert.deepEqual(
    actions.map((b) => [textOf(b), shown(b)]),
    [
      ["Delete", "Delete"],
      ["Import JSON", "Import"],
      ["Export JSON", "Export"],
      ["Export PDF", "PDF"],
      ["More", "More"],
    ],
  );
  assert.deepEqual(
    actions.map((b) => b.getAttribute("aria-label")),
    ["Delete resume", "Import JSON", "Export JSON", "Export PDF", null],
    "a shortened label leaves its button without its full name",
  );
  for (const action of actions) {
    assert.ok(action.classList.contains("max-lg:flex-col"), `${textOf(action)} doesn't put its icon over its label`);
    assert.equal(labelParts(action), 1, `${textOf(action)}'s label is split over several flex items`);
  }
  assert.ok(header.querySelector('[role="separator"]')?.classList.contains("max-lg:hidden"), "the divider shows below lg");
  assert.ok(header.querySelector(".lg\\:sr-only"), "More's label is hidden below lg");
  await unmount();
});

test("below the lg breakpoint, the preview keeps 16px of padding at its sides, 24px from lg", async () => {
  const { container, unmount } = await renderFrame();
  const wrapper = tabbedPanes(container).preview.firstElementChild;
  assert.ok(wrapper, "the Preview pane has no wrapper");
  for (const name of ["px-6", "max-lg:px-4"]) {
    assert.ok(wrapper.classList.contains(name), `the preview wrapper lacks ${name}`);
  }
  await unmount();
});

test("when the saved resume can't be restored, the header says a copy is kept, not that it is saved", async () => {
  localStorage.setItem(RESUME_STORAGE_KEY, "not json");
  const { container, unmount } = await renderFrame();
  const header = container.querySelector("header");
  assert.match(textOf(header), /Couldn't open your saved resume\. A copy is kept\./);
  assert.doesNotMatch(textOf(header), /Saved to this browser/);
  assert.equal(header?.querySelector(".lucide-check"), null, "the recovered status has a check icon");
  assert.match(textOf(header?.querySelector('[role="alert"]') ?? null), /A copy is kept/, "the recovery message isn't announced");
  assert.equal(localStorage.getItem(RESUME_RECOVERY_KEY), "not json");
  await unmount();
});

test("after a failed restore, the header keeps saying a copy is kept until an edit is written", async () => {
  localStorage.setItem(RESUME_STORAGE_KEY, "not json");
  const { container, type, unmount } = await renderFrame();
  const header = () => textOf(container.querySelector("header"));

  await type("Ada");
  await wait(499);
  assert.match(header(), /Couldn't open your saved resume\. A copy is kept\./);
  assert.doesNotMatch(header(), /Saved to this browser|Saving…/);

  await wait(1);
  assert.match(header(), /Saved to this browser/);
  assert.doesNotMatch(header(), /Couldn't open/);
  await unmount();
});

test("an edit not yet written shows Saving… in the header, then Saved to this browser once written", async () => {
  const { container, type, unmount } = await renderFrame();
  const header = () => container.querySelector("header");

  await type("Ada");
  await wait(499);
  assert.match(textOf(header()), /Saving…/);
  assert.doesNotMatch(textOf(header()), /Saved to this browser/);

  await wait(1);
  assert.match(textOf(header()), /Saved to this browser/);
  assert.doesNotMatch(textOf(header()), /Saving…/);
  await unmount();
});

test("when an autosave can't write to storage, the header says so, as the storage notice does", async () => {
  // Patched on the prototype: assigning to a real Storage's setItem would only store an item.
  const setItem = mock.method(window.Storage.prototype, "setItem", () => {
    throw new Error("storage is full");
  });
  const notice = "Changes aren't being saved in this browser.";
  const { container, type, unmount } = await renderFrame();
  const header = () => container.querySelector("header");
  assert.match(textOf(header()), /Not saved yet/);
  assert.ok(!textOf(container).includes(notice), "the notice showed before a write failed");

  await type("Ada");
  await wait(499);
  assert.match(textOf(header()), /Saving…/, "the header doesn't say the edit is waiting to be saved");
  assert.doesNotMatch(textOf(header()), /Saved to this browser/, "the header says an unwritten edit is saved");
  assert.equal(header()?.querySelector(".lucide-check"), null, "the saving status has a check icon");
  assert.ok(!textOf(container).includes(notice), "the notice showed before the autosave");
  assert.equal(setItem.mock.callCount(), 0);

  await wait(1);
  assert.equal(setItem.mock.callCount(), 1);
  assert.match(textOf(header()), /Not saved: storage unavailable/);
  assert.doesNotMatch(textOf(header()), /Saved to this browser/);
  assert.equal(header()?.querySelector(".lucide-check"), null, "the unavailable status has a check icon");
  assert.ok(textOf(container).includes(notice), "the notice didn't show the failed write");
  await unmount();
});

test("when a later autosave can write again, the header goes back to saved and the notice goes away", async () => {
  let full = true;
  const setItem = window.Storage.prototype.setItem;
  mock.method(window.Storage.prototype, "setItem", function (this: Storage, key: string, value: string) {
    if (full) throw new Error("storage is full");
    setItem.call(this, key, value);
  });
  const notice = "Changes aren't being saved in this browser.";
  const { container, type, unmount } = await renderFrame();
  const header = () => container.querySelector("header");

  await type("Ada");
  await wait(500);
  assert.match(textOf(header()), /Not saved: storage unavailable/);

  full = false;
  await type("Ada Lovelace");
  await wait(500);
  assert.match(textOf(header()), /Saved to this browser/);
  assert.doesNotMatch(textOf(header()), /Not saved/);
  assert.ok(header()?.querySelector(".lucide-check"), "the saved status has no check icon");
  assert.ok(!textOf(container).includes(notice), "the notice stayed after a write worked");
  await unmount();
});

test("when localStorage is blocked at load, the header and the notice say so without an edit", async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  assert.ok(original, "the test DOM has no localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw new Error("access denied");
    },
  });
  try {
    const { container, unmount } = await renderFrame();
    const header = container.querySelector("header");
    assert.match(textOf(header), /Not saved: storage unavailable/);
    assert.doesNotMatch(textOf(header), /Saved to this browser/);
    assert.equal(header?.querySelector(".lucide-check"), null, "the unavailable status has a check icon");
    assert.ok(textOf(container).includes("Changes aren't being saved in this browser."), "the notice didn't show");
    await unmount();
  } finally {
    Object.defineProperty(globalThis, "localStorage", original);
  }
});

// Fails when the header and the storage notice disagree: the notice shows exactly when the header says storage is unavailable,
// and the header never claims a save, done or under way, while the notice shows.
const assertHeaderAgreesWithNotice = (container: HTMLElement, step: string) => {
  const header = textOf(container.querySelector("header"));
  const notice = textOf(container).includes("Changes aren't being saved in this browser.");
  assert.equal(/Not saved: storage unavailable/.test(header), notice, `${step}: the header says "${header}" and the notice is ${notice ? "shown" : "hidden"}`);
  if (notice) assert.doesNotMatch(header, /Saved to this browser|Saving…/, `${step}: the header claims a save the notice denies`);
};

// Makes writes to localStorage throw while `full()` is true, as a full quota does.
const mockFullStorage = (full: () => boolean) => {
  const setItem = window.Storage.prototype.setItem;
  mock.method(window.Storage.prototype, "setItem", function (this: Storage, key: string, value: string) {
    if (full()) throw new DOMException("full", "QuotaExceededError");
    setItem.call(this, key, value);
  });
};

test("the header and the storage notice agree through a first visit, a pending edit, a failed write, its retries and a working write", async () => {
  let full = false;
  mockFullStorage(() => full);
  const { container, type, unmount } = await renderFrame();
  assertHeaderAgreesWithNotice(container, "first visit");

  await type("Ada");
  assertHeaderAgreesWithNotice(container, "edit pending");
  await wait(500);
  assertHeaderAgreesWithNotice(container, "edit written");

  full = true;
  await type("Ada L");
  await wait(500);
  assertHeaderAgreesWithNotice(container, "write failed");
  assert.match(textOf(container.querySelector("header")), /Not saved: storage unavailable/);

  await type("Ada Lo");
  await wait(499);
  assertHeaderAgreesWithNotice(container, "retry pending");
  await wait(1);
  assertHeaderAgreesWithNotice(container, "retry failed");

  full = false;
  await type("Ada Lovelace");
  await wait(499);
  assertHeaderAgreesWithNotice(container, "last retry pending");
  await wait(1);
  assertHeaderAgreesWithNotice(container, "retry written");
  assert.match(textOf(container.querySelector("header")), /Saved to this browser/);
  await unmount();
});

for (const full of [false, true]) {
  test(`the header and the storage notice agree when a saved resume can't be restored and its copy ${full ? "can't be" : "is"} kept`, async () => {
    localStorage.setItem(RESUME_STORAGE_KEY, "not json");
    mockFullStorage(() => full);
    const { container, unmount } = await renderFrame();
    assertHeaderAgreesWithNotice(container, "restore failed");
    assert.match(textOf(container.querySelector("header")), full ? /Not saved: storage unavailable/ : /Couldn't open your saved resume/);
    await unmount();
  });
}

test("the toolbar counts the pages the preview was split into, and recounts after an edit", async () => {
  pageCount = 3;
  const { container, type, unmount } = await renderFrame();
  assert.equal(counter(container), "Page 1 of 3");

  pageCount = 2;
  await type("Ada");
  await wait(299);
  assert.equal(counter(container), "Page 1 of 3", "the pages were recounted before the re-split");
  await wait(1);
  assert.equal(counter(container), "Page 1 of 2");
  await unmount();
});

test("a failed split shows no page counter, as the unsplit resume has no count of pages", async () => {
  pageCount = 3;
  const { container, type, unmount } = await renderFrame();
  assert.equal(counter(container), "Page 1 of 3");

  pageCount = 5;
  failing = true;
  await type("Ada");
  await wait(300);
  assert.equal(counter(container), undefined);

  failing = false;
  await type("Grace");
  await wait(300);
  assert.equal(counter(container), "Page 1 of 5", "the counter didn't come back with the pages");
  await unmount();
});

test("the preview's zoom fits an A4 sheet to the pane's width, and is refitted on resize", async () => {
  const { container, unmount } = await renderFrame();
  const zoomed = container.querySelector<HTMLElement>('[style*="--preview-zoom"]');
  assert.ok(zoomed, "the frame has no zoomed preview wrapper");
  const toolbar = container.querySelector('[aria-label="Preview controls"]');
  assert.ok(toolbar, "the frame has no preview toolbar");
  // jsdom lays nothing out, so the pane measures 0 wide: the zoom stays at the design's 76%.
  assert.equal(zoomed.style.getPropertyValue("--preview-zoom"), "0.76");
  assert.match(textOf(toolbar), /76%/);

  // A pane 266px wide, as on a 390px phone (less the section rail and the pane's padding).
  let width = 266;
  Object.defineProperty(zoomed, "clientWidth", { configurable: true, get: () => width });
  await act(async () => window.dispatchEvent(new window.Event("resize")));
  assert.equal(zoomed.style.getPropertyValue("--preview-zoom"), "0.33");
  assert.match(textOf(toolbar), /33%/);

  // Rotated to landscape: wider than the sheet at 76%, so the zoom stops there.
  width = 900;
  await act(async () => window.dispatchEvent(new window.Event("resize")));
  assert.equal(zoomed.style.getPropertyValue("--preview-zoom"), "0.76");
  assert.match(textOf(toolbar), /76%/);
  await unmount();
});

test("refitting the preview's zoom keeps the split pages, as the zoom scales the sheet and not its content", async () => {
  pageCount = 2;
  const { container, unmount } = await renderFrame();
  const zoomed = container.querySelector<HTMLElement>('[style*="--preview-zoom"]');
  assert.ok(zoomed, "the frame has no zoomed preview wrapper");
  const preview = (Previewer.prototype.preview as unknown as Mock<Previewer["preview"]>).mock;
  const splits = preview.callCount();
  const firstPage = zoomed.querySelector('[role="article"]');
  assert.ok(firstPage, "the preview has no split page");

  Object.defineProperty(zoomed, "clientWidth", { configurable: true, get: () => 266 });
  await act(async () => window.dispatchEvent(new window.Event("resize")));
  await wait(300);
  assert.equal(zoomed.style.getPropertyValue("--preview-zoom"), "0.33");
  assert.equal(preview.callCount(), splits, "the refit split the resume into pages again");
  assert.equal(zoomed.querySelectorAll('[role="article"]').length, 2);
  assert.ok(zoomed.querySelector('[role="article"]') === firstPage, "the refit replaced the split pages");
  await unmount();
});

test("until the first split ends, the toolbar shows Page 1 of 1", async () => {
  // A split that never ends.
  mock.method(Previewer.prototype, "preview", () => new Promise(() => {}));
  pageCount = 3;
  const { container, unmount } = await renderFrame();
  assert.equal(counter(container), "Page 1 of 1");
  await unmount();
});

test("clicking Export PDF opens the browser's print dialog", async () => {
  // jsdom has no print dialog.
  const print = mock.method(window, "print", () => {});
  const { container, unmount } = await renderFrame();
  const button = [...container.querySelectorAll("button")].find((b) => textOf(b) === "Export PDF");
  assert.ok(button, "the frame has no Export PDF button");
  assert.equal(print.mock.callCount(), 0);

  await act(async () => button.click());
  assert.equal(print.mock.callCount(), 1);
  await unmount();
});

// Captures what Export JSON hands to the browser: the file's blob, name and URL. The link's click is
// replaced, as jsdom would try to navigate.
function captureDownloads() {
  const blobs: Blob[] = [];
  const names: string[] = [];
  const hrefs: string[] = [];
  const createObjectURL = mock.method(URL, "createObjectURL", (blob: Blob) => {
    blobs.push(blob);
    return `blob:resume-${blobs.length}`;
  });
  const revokeObjectURL = mock.method(URL, "revokeObjectURL", () => {});
  const click = mock.method(window.HTMLAnchorElement.prototype, "click", function (this: HTMLAnchorElement) {
    names.push(this.download);
    hrefs.push(this.href);
  });
  return { blobs, names, hrefs, createObjectURL, revokeObjectURL, click };
}

const clickExportJson = async (container: HTMLElement) => {
  const button = [...container.querySelectorAll("button")].find((b) => textOf(b) === "Export JSON");
  assert.ok(button, "the frame has no Export JSON button");
  await act(async () => button.click());
};

test("clicking Export JSON downloads one .json file named after the full name, passing the schema", async () => {
  const { blobs, names, hrefs } = captureDownloads();
  const { container, type, unmount } = await renderFrame();
  await type("Ada Lovelace");
  await wait(500);
  assert.equal(names.length, 0, "a download started before the click");

  await clickExportJson(container);
  assert.equal(names.length, 1);
  assert.deepEqual(hrefs, ["blob:resume-1"], "the link doesn't point at the file");
  assert.match(names[0], /^resume-Ada-Lovelace-\d{4}-\d{2}-\d{2}\.json$/);
  assert.equal(blobs.length, 1);
  assert.equal(blobs[0].type, "application/json");
  const result = ResumeSchema.safeParse(JSON.parse(await blobs[0].text()));
  assert.ok(result.success, "the file doesn't pass the schema");
  assert.equal(result.data.schemaVersion, 2);
  assert.equal(result.data.header.fullName, "Ada Lovelace");
  await unmount();
});

test("Export JSON includes an edit made just before the click, with no wait for the autosave", async () => {
  const { blobs, names } = captureDownloads();
  const { container, type, unmount } = await renderFrame();
  await type("Grace Hopper");

  await clickExportJson(container);
  assert.match(names[0], /^resume-Grace-Hopper-/);
  const result = ResumeSchema.safeParse(JSON.parse(await blobs[0].text()));
  assert.ok(result.success, "the file doesn't pass the schema");
  assert.equal(result.data.header.fullName, "Grace Hopper");
  await unmount();
});

test("Export JSON downloads the edited resume when localStorage is blocked", async () => {
  const { blobs, names } = captureDownloads();
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  assert.ok(original, "the test DOM has no localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw new Error("access denied");
    },
  });
  try {
    const { container, type, unmount } = await renderFrame();
    await type("Ada Lovelace");

    await clickExportJson(container);
    assert.equal(names.length, 1);
    const result = ResumeSchema.safeParse(JSON.parse(await blobs[0].text()));
    assert.ok(result.success, "the file doesn't pass the schema");
    assert.equal(result.data.header.fullName, "Ada Lovelace");
    await unmount();
  } finally {
    Object.defineProperty(globalThis, "localStorage", original);
  }
});

test("Export JSON removes its link and revokes the file's URL once the download has started", async () => {
  const { createObjectURL, revokeObjectURL, click } = captureDownloads();
  const { container, unmount } = await renderFrame();

  await clickExportJson(container);
  assert.equal(click.mock.callCount(), 1);
  assert.equal(document.querySelectorAll("a[download]").length, 0, "the link stayed in the document");
  assert.equal(revokeObjectURL.mock.callCount(), 0, "the URL was revoked before the download could start");

  await wait(60_000);
  assert.equal(createObjectURL.mock.callCount(), 1);
  assert.equal(revokeObjectURL.mock.callCount(), 1);
  assert.deepEqual(revokeObjectURL.mock.calls[0].arguments, ["blob:resume-1"]);
  await unmount();
});

test("Export JSON does nothing until the saved resume is read back, then downloads it", async () => {
  const { blobs, names } = captureDownloads();
  const resume = createExampleResume();
  resume.header.fullName = "Saved Name";
  localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify({ state: { resume }, version: RESUME_STORE_VERSION }));

  // Layout effects run before the provider's effect that reads the saved resume back, so this
  // clicks while the store still holds the example resume.
  const ClickWhileLoading = () => {
    useLayoutEffect(() => {
      const button = [...document.querySelectorAll("button")].find((b) => textOf(b) === "Export JSON");
      assert.ok(button, "the frame has no Export JSON button");
      button.click();
    }, []);
    return null;
  };
  const { container, unmount } = await renderInRouter(
    createElement(ResumeStoreProvider, null, createElement(BuilderFrame), createElement(ClickWhileLoading)),
  );
  await settle();
  assert.equal(names.length, 0, "the example resume was downloaded in place of the saved one");

  await clickExportJson(container);
  assert.equal(names.length, 1);
  assert.match(names[0], /^resume-Saved-Name-/);
  const result = ResumeSchema.safeParse(JSON.parse(await blobs[0].text()));
  assert.ok(result.success, "the file doesn't pass the schema");
  assert.equal(result.data.header.fullName, "Saved Name");
  await unmount();
});

const printEvent = (event: "beforeprint" | "afterprint") => act(async () => void window.dispatchEvent(new window.Event(event)));

test("while printing, the title is built from the full name, and it is restored afterwards", async () => {
  document.title = "Resumaker";
  const { type, unmount } = await renderFrame();
  await type("Jane Doe");
  assert.equal(document.title, "Resumaker", "the title changed before printing");

  await printEvent("beforeprint");
  assert.equal(document.title, "Jane-Doe-Resume");
  await printEvent("afterprint");
  assert.equal(document.title, "Resumaker");
  await unmount();
});

test("printing uses the name as last edited, and a blank name gives Resume", async () => {
  document.title = "Resumaker";
  const { type, unmount } = await renderFrame();
  await type("Jane Doe");
  await printEvent("beforeprint");
  await printEvent("afterprint");

  await type("Ada Lovelace");
  await printEvent("beforeprint");
  assert.equal(document.title, "Ada-Lovelace-Resume");
  await printEvent("afterprint");

  await type("   ");
  await printEvent("beforeprint");
  assert.equal(document.title, "Resume");
  await printEvent("afterprint");
  assert.equal(document.title, "Resumaker");
  await unmount();
});

test("printing uses the saved name once it is read back", async () => {
  document.title = "Resumaker";
  const resume = createExampleResume();
  resume.header.fullName = "Saved Name";
  localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify({ state: { resume }, version: RESUME_STORE_VERSION }));
  const { unmount } = await renderFrame();

  await printEvent("beforeprint");
  assert.equal(document.title, "Saved-Name-Resume");
  await printEvent("afterprint");
  await unmount();
});

test("a second beforeprint with no afterprint doesn't lose the original title", async () => {
  document.title = "Resumaker";
  const { type, unmount } = await renderFrame();
  await type("Jane Doe");

  await printEvent("beforeprint");
  await type("Ada Lovelace");
  await printEvent("beforeprint");
  assert.equal(document.title, "Ada-Lovelace-Resume");
  await printEvent("afterprint");
  assert.equal(document.title, "Resumaker");

  // Nothing to restore: a title set since then stays.
  document.title = "Changed";
  await printEvent("afterprint");
  assert.equal(document.title, "Changed");
  await unmount();
});

test("leaving the builder mid-print restores the title, and later prints leave it alone", async () => {
  document.title = "Resumaker";
  const { type, unmount } = await renderFrame();
  await type("Jane Doe");
  await printEvent("beforeprint");
  assert.equal(document.title, "Jane-Doe-Resume");

  await unmount();
  assert.equal(document.title, "Resumaker");
  await printEvent("beforeprint");
  assert.equal(document.title, "Resumaker", "an unmounted builder still handled printing");
});

test("leaving the builder mid-print leaves a title set since printing began", async () => {
  document.title = "Resumaker";
  const { type, unmount } = await renderFrame();
  await type("Jane Doe");
  await printEvent("beforeprint");

  // As the next route's title, set when it commits, before the builder's effects clean up.
  document.title = "Next route";
  await unmount();
  assert.equal(document.title, "Next route");
});

test("the header's Delete button doesn't ask through window.confirm, and leaves the resume in place", async () => {
  const confirm = mock.method(window, "confirm", () => true);
  const { container, type, fullName, unmount } = await renderFrame();
  await type("Jane Doe");

  const button = container.querySelector('button[aria-label="Delete resume"]');
  assert.ok(button instanceof window.HTMLButtonElement, "the header has no Delete resume button");
  await act(async () => button.click());
  await settle();
  assert.equal(confirm.mock.callCount(), 0, "window.confirm was called");
  assert.equal(fullName(), "Jane Doe", "the resume was cleared");
  assert.deepEqual(pushed, [], "the browser left the builder");
  await unmount();
});

// Clicks the header's Delete button, the one named by its aria-label (the dialog has its own Delete).
const clickHeaderDelete = async (container: HTMLElement) => {
  const button = container.querySelector('button[aria-label="Delete resume"]');
  assert.ok(button instanceof window.HTMLButtonElement, "the header has no Delete resume button");
  await act(async () => button.click());
  await settle();
};

// The delete dialog's Export & delete button.
const exportAndDeleteButton = () => {
  const dialog = document.querySelector("dialog");
  assert.ok(dialog, "no dialog was rendered");
  const button = [...dialog.querySelectorAll("button")].find((b) => textOf(b) === "Export & delete");
  assert.ok(button, "the dialog has no Export & delete button");
  return button;
};

test("the delete dialog's Export & delete downloads one .json file named as Export JSON names it", async () => {
  const { blobs, names, hrefs } = captureDownloads();
  const { container, type, unmount } = await renderFrame();
  await type("Ada Lovelace");
  await clickHeaderDelete(container);
  assert.ok(document.querySelector("dialog")?.open, "the dialog didn't open");
  assert.equal(names.length, 0, "a download started before the click");

  const button = exportAndDeleteButton();
  assert.equal(button.disabled, false, "Export & delete is disabled");
  await act(async () => button.click());
  await settle();
  assert.equal(names.length, 1);
  assert.deepEqual(hrefs, ["blob:resume-1"], "the link doesn't point at the file");
  assert.match(names[0], /^resume-Ada-Lovelace-\d{4}-\d{2}-\d{2}\.json$/);
  assert.equal(blobs.length, 1);
  assert.equal(blobs[0].type, "application/json");
  await unmount();
});

test("the delete dialog's Export & delete is disabled until the saved resume is read back", async () => {
  const resume = createExampleResume();
  resume.header.fullName = "Saved Name";
  localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify({ state: { resume }, version: RESUME_STORE_VERSION }));

  // Layout effects run before the provider's effect that reads the saved resume back, so this
  // sees the button while the store still holds the example resume.
  let disabledWhileLoading: boolean | undefined;
  const CheckWhileLoading = () => {
    useLayoutEffect(() => {
      disabledWhileLoading = exportAndDeleteButton().disabled;
    }, []);
    return null;
  };
  const { unmount } = await renderInRouter(
    createElement(ResumeStoreProvider, null, createElement(BuilderFrame), createElement(CheckWhileLoading)),
  );
  await settle();
  assert.equal(disabledWhileLoading, true, "Export & delete was enabled before the saved resume was read back");
  assert.equal(exportAndDeleteButton().disabled, false, "Export & delete stayed disabled");
  await unmount();
});

test("clicking Delete opens the delete dialog as a modal, naming the resume's owner in bold", async () => {
  // Only showModal() makes the page behind inert, so the dialog must open through it.
  const showModal = mock.method(window.HTMLDialogElement.prototype, "showModal");
  const { container, type, unmount } = await renderFrame();
  await type("Jane Doe");
  const dialog = dialogNamed("Delete this resume?");
  assert.ok(dialog, "no dialog was rendered");
  assert.equal(dialog.open, false, "the dialog was open before the click");
  assert.equal(showModal.mock.callCount(), 0);

  await clickHeaderDelete(container);
  assert.equal(showModal.mock.callCount(), 1);
  assert.equal(showModal.mock.calls[0].this, dialog, "showModal() opened another element");
  assert.equal(dialog.open, true);
  assert.equal(textOf(dialog.querySelector("h2")), "Delete this resume?");
  assert.equal(textOf(dialog.querySelector("p strong")), "Jane Doe");
  await unmount();
});

test("the open delete dialog is announced as a dialog named Delete this resume?, described by its body", async () => {
  const { container, type, unmount } = await renderFrame();
  await type("Jane Doe");

  await clickHeaderDelete(container);
  const dialog = dialogNamed("Delete this resume?");
  assert.ok(dialog?.open, "the dialog didn't open");
  // A native <dialog> has the dialog role; a role attribute would replace it.
  assert.equal(dialog.getAttribute("role"), null, "the dialog overrides its native role");
  const name = document.getElementById(dialog.getAttribute("aria-labelledby") ?? "");
  assert.ok(name && dialog.contains(name), "the dialog's name isn't an element inside it");
  assert.equal(textOf(name), "Delete this resume?");
  const description = document.getElementById(dialog.getAttribute("aria-describedby") ?? "");
  assert.ok(description && dialog.contains(description), "the dialog's description isn't an element inside it");
  assert.match(textOf(description), /^This permanently removes Jane Doe/);
  await unmount();
});

test("with a blank name, the delete dialog says your resume", async () => {
  const { container, type, unmount } = await renderFrame();
  await type("   ");

  await clickHeaderDelete(container);
  const dialog = dialogNamed("Delete this resume?");
  assert.ok(dialog?.open, "the dialog didn't open");
  assert.equal(dialog.querySelector("p strong"), null, "the body bolds an empty name");
  assert.match(textOf(dialog.querySelector("p")), /^This permanently removes your resume from this browser\./);
  await unmount();
});

// Presses Escape in the open dialog as the browser does: a cancelable cancel event, then close()
// unless a handler prevented it.
const pressEscape = async (dialog: HTMLDialogElement) => {
  await act(async () => {
    if (dialog.dispatchEvent(new window.Event("cancel", { cancelable: true }))) dialog.close();
  });
  await settle();
};

test("the delete dialog's Cancel closes it and leaves the resume and the page as they were", async () => {
  const { container, type, resume, unmount } = await renderFrame();
  await type("Jane Doe");
  const before = structuredClone(resume());
  await clickHeaderDelete(container);
  const dialog = dialogNamed("Delete this resume?");
  assert.ok(dialog?.open, "the dialog didn't open");
  const close = mock.method(window.HTMLDialogElement.prototype, "close");

  const cancel = [...dialog.querySelectorAll("button")].find((b) => textOf(b) === "Cancel");
  assert.ok(cancel, "the dialog has no Cancel button");
  await act(async () => cancel.click());
  await settle();
  // close() hands focus back to the header's Delete button, which opened the dialog.
  assert.equal(close.mock.callCount(), 1);
  assert.equal(dialog.open, false);
  assert.deepEqual(resume(), before, "the resume changed");
  assert.deepEqual(pushed, [], "the browser left the builder");
  await unmount();
});

test("Escape closes the delete dialog and leaves the resume and the page as they were", async () => {
  const { container, type, resume, unmount } = await renderFrame();
  await type("Jane Doe");
  const before = structuredClone(resume());
  await clickHeaderDelete(container);
  const dialog = dialogNamed("Delete this resume?");
  assert.ok(dialog?.open, "the dialog didn't open");
  const close = mock.method(window.HTMLDialogElement.prototype, "close");

  await pressEscape(dialog);
  assert.equal(close.mock.callCount(), 1);
  assert.equal(dialog.open, false);
  assert.deepEqual(resume(), before, "the resume changed");
  assert.deepEqual(pushed, [], "the browser left the builder");
  await unmount();
});

test("after Escape, Delete opens the delete dialog again", async () => {
  const showModal = mock.method(window.HTMLDialogElement.prototype, "showModal");
  const { container, unmount } = await renderFrame();
  await clickHeaderDelete(container);
  const dialog = dialogNamed("Delete this resume?");
  assert.ok(dialog?.open, "the dialog didn't open");

  await pressEscape(dialog);
  await clickHeaderDelete(container);
  assert.equal(showModal.mock.callCount(), 2, "the dialog didn't open again");
  assert.equal(dialog.open, true);
  await unmount();
});

// The resume saved in storage, or null when nothing is saved.
const savedResume = () => {
  const raw = localStorage.getItem(RESUME_STORAGE_KEY);
  return raw === null ? null : (JSON.parse(raw) as { state: { resume: unknown } }).state.resume;
};

test("the delete dialog's Delete removes the saved resume and its recovery copy, then goes to /", async () => {
  const saved = createExampleResume();
  saved.header.fullName = "Saved Name";
  localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify({ state: { resume: saved }, version: RESUME_STORE_VERSION }));
  localStorage.setItem(RESUME_RECOVERY_KEY, "an earlier unreadable save");
  // What storage held when the browser was sent away. Patched before the render, as
  // useRouter() hands out a copy of the router.
  const atPush: { saved: unknown; recovery: string | null }[] = [];
  mock.method(router, "push", (href: string) => {
    atPush.push({ saved: savedResume(), recovery: localStorage.getItem(RESUME_RECOVERY_KEY) });
    pushed.push(href);
  });
  const { container, type, resume, unmount } = await renderFrame();
  // Left to the autosave, which must not write it back after the delete.
  await type("Jane Doe");
  await clickHeaderDelete(container);
  const dialog = dialogNamed("Delete this resume?");
  assert.ok(dialog?.open, "the dialog didn't open");

  const remove = [...dialog.querySelectorAll("button")].find((b) => textOf(b) === "Delete");
  assert.ok(remove, "the dialog has no Delete button");
  await act(async () => remove.click());
  await settle();
  const empty = createEmptyResume();
  assert.deepEqual(pushed, ["/"]);
  assert.deepEqual(resume(), empty, "the store still holds the old resume");
  assert.equal(atPush.length, 1);
  assert.deepEqual(atPush[0].saved, empty, "the browser left before the saved resume was replaced");
  assert.equal(atPush[0].recovery, null, "the browser left before the recovery copy was removed");

  await wait(AUTOSAVE_DELAY_MS);
  assert.deepEqual(savedResume(), empty, "the old resume was saved back");
  assert.equal(localStorage.getItem(RESUME_RECOVERY_KEY), null);
  await unmount();
});

// Clicks the header's Delete, then the open delete dialog's Delete, and lets what it starts settle.
const confirmDelete = async (container: HTMLElement) => {
  await clickHeaderDelete(container);
  const dialog = document.querySelector("dialog");
  assert.ok(dialog?.open, "the dialog didn't open");
  const remove = [...dialog.querySelectorAll("button")].find((b) => textOf(b) === "Delete");
  assert.ok(remove, "the dialog has no Delete button");
  await act(async () => remove.click());
  await settle();
};

test("the delete dialog's Delete leaves the landing page a one-time deleted notice before going to /", async () => {
  // The test DOM gives the window a sessionStorage, but not the globals the frame reads.
  const session = window.sessionStorage;
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: session });
  // Whether the notice was set when the browser was sent away.
  const atPush: boolean[] = [];
  mock.method(router, "push", (href: string) => {
    atPush.push(takeResumeDeleted(session));
    pushed.push(href);
  });
  try {
    const { container, unmount } = await renderFrame();
    await confirmDelete(container);
    assert.deepEqual(pushed, ["/"]);
    assert.deepEqual(atPush, [true], "the browser left before the deleted notice was set");
    await unmount();
  } finally {
    session.clear();
    Reflect.deleteProperty(globalThis, "sessionStorage");
  }
});

test("when sessionStorage is blocked, the delete dialog's Delete still removes the saved resume and goes to /", async () => {
  const saved = createExampleResume();
  saved.header.fullName = "Saved Name";
  localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify({ state: { resume: saved }, version: RESUME_STORE_VERSION }));
  let attempts = 0;
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    get() {
      attempts += 1;
      throw new DOMException("Access denied", "SecurityError");
    },
  });
  try {
    const { container, resume, unmount } = await renderFrame();
    await confirmDelete(container);
    assert.ok(attempts > 0, "the delete never tried to set the deleted notice");
    assert.deepEqual(pushed, ["/"]);
    assert.deepEqual(resume(), createEmptyResume(), "the store still holds the old resume");
    assert.deepEqual(savedResume(), createEmptyResume(), "the saved resume wasn't replaced");
    await unmount();
  } finally {
    Reflect.deleteProperty(globalThis, "sessionStorage");
  }
});

test("the delete dialog's Delete empties the Header card and the preview, and they stay empty after a reload", async () => {
  const saved = createExampleResume();
  saved.header.fullName = "Saved Name";
  localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify({ state: { resume: saved }, version: RESUME_STORE_VERSION }));
  const expectEmpty = (container: HTMLElement, when: string) => {
    assert.deepEqual(headerFieldValues(container), ["", "", "", ""], `the Header card's fields aren't empty ${when}`);
    assert.ok(container.querySelector('input[aria-label^="Link "]') === null, `the Header card still has a link row ${when}`);
    const { sheets } = previewSheets(container);
    assert.ok(sheets.length > 0, `the preview shows no resume ${when}`);
    for (const sheet of sheets) assert.equal(textOf(sheet), "", `the preview isn't empty ${when}`);
  };
  const first = await renderFrame();
  assert.match(textOf(previewSheets(first.container).preview), /Saved Name/, "the preview didn't show the saved resume");
  await confirmDelete(first.container);
  expectEmpty(first.container, "after Delete");
  await first.unmount();

  const reloaded = await renderFrame();
  expectEmpty(reloaded.container, "after a reload");
  await reloaded.unmount();
});

test("the delete dialog's Export & delete starts the download, then removes the saved resume, then goes to /", async () => {
  const saved = createExampleResume();
  saved.header.fullName = "Saved Name";
  localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify({ state: { resume: saved }, version: RESUME_STORE_VERSION }));
  localStorage.setItem(RESUME_RECOVERY_KEY, "an earlier unreadable save");
  // What storage held when the download started and when the browser was sent away, in that
  // order. The link's click is replaced, as jsdom would try to navigate; push is patched before
  // the render, as useRouter() hands out a copy of the router.
  const steps: { step: string; saved: unknown; recovery: string | null }[] = [];
  const record = (step: string) =>
    steps.push({ step, saved: savedResume(), recovery: localStorage.getItem(RESUME_RECOVERY_KEY) });
  mock.method(URL, "createObjectURL", () => "blob:resume-1");
  mock.method(URL, "revokeObjectURL", () => {});
  mock.method(window.HTMLAnchorElement.prototype, "click", () => record("download"));
  mock.method(router, "push", (href: string) => {
    record("push");
    pushed.push(href);
  });
  const { container, resume, unmount } = await renderFrame();
  await clickHeaderDelete(container);
  assert.ok(document.querySelector("dialog")?.open, "the dialog didn't open");

  const button = exportAndDeleteButton();
  await act(async () => button.click());
  await settle();
  const empty = createEmptyResume();
  assert.deepEqual(
    steps.map(({ step }) => step),
    ["download", "push"],
    "the download didn't start once, before the browser left",
  );
  assert.deepEqual(steps[0].saved, saved, "the saved resume was replaced before the download started");
  assert.equal(steps[0].recovery, "an earlier unreadable save", "the recovery copy was removed before the download started");
  assert.deepEqual(pushed, ["/"]);
  assert.deepEqual(resume(), empty, "the store still holds the old resume");
  assert.deepEqual(steps[1].saved, empty, "the browser left before the saved resume was replaced");
  assert.equal(steps[1].recovery, null, "the browser left before the recovery copy was removed");

  await wait(AUTOSAVE_DELAY_MS);
  assert.deepEqual(savedResume(), empty, "the old resume was saved back");
  assert.equal(localStorage.getItem(RESUME_RECOVERY_KEY), null);
  await unmount();
});

test("the file Export & delete downloads is the resume as edited, and passes the schema", async () => {
  const { blobs } = captureDownloads();
  const { container, type, unmount } = await renderFrame();
  await type("Ada Lovelace");
  await clickHeaderDelete(container);

  await act(async () => exportAndDeleteButton().click());
  await settle();
  assert.equal(blobs.length, 1);
  const result = ResumeSchema.safeParse(JSON.parse(await blobs[0].text()));
  assert.ok(result.success, "the file doesn't pass the schema");
  assert.equal(result.data.schemaVersion, 2);
  assert.equal(result.data.header.fullName, "Ada Lovelace");
  await unmount();
});

const EXPORT_ERROR = "Couldn't export your resume, so it wasn't deleted. Try again.";

// The alert inside the delete dialog, or null when it shows none.
const dialogAlert = () => document.querySelector('dialog [role="alert"]');

test("Export & delete downloads nothing and keeps the resume when it doesn't pass the schema", async () => {
  const { names } = captureDownloads();
  const push = mock.method(router, "push", (href: string) => void pushed.push(href));
  const { container, type, setSettings, resume, unmount } = await renderFrame();
  await type("Ada Lovelace");
  await setSettings({ accentColor: "red" });
  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume();
  assert.ok(saved, "the edited resume wasn't saved");
  await clickHeaderDelete(container);

  await act(async () => exportAndDeleteButton().click());
  await settle();
  assert.deepEqual(names, [], "a file was downloaded");
  assert.equal(push.mock.callCount(), 0, "the browser left the builder");
  assert.equal(document.querySelector("dialog")?.open, true, "the dialog closed");
  assert.equal(textOf(dialogAlert()), EXPORT_ERROR);
  assert.equal(resume()?.header.fullName, "Ada Lovelace", "the store's resume was cleared");
  await wait(AUTOSAVE_DELAY_MS);
  assert.deepEqual(savedResume(), saved, "the saved resume changed");
  await unmount();
});

// Makes the download throw, as a browser that can't make a URL for the file would.
const failDownloads = () =>
  mock.method(URL, "createObjectURL", () => {
    throw new Error("no URL for the file");
  });

test("when the export throws, Export & delete keeps the resume and the dialog open, and says so in the dialog", async () => {
  failDownloads();
  const push = mock.method(router, "push", (href: string) => void pushed.push(href));
  const { container, type, resume, unmount } = await renderFrame();
  await type("Ada Lovelace");
  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume();
  assert.ok(saved, "the edited resume wasn't saved");
  await clickHeaderDelete(container);
  assert.equal(dialogAlert(), null, "the dialog shows an error before Export & delete was clicked");

  await act(async () => exportAndDeleteButton().click());
  await settle();
  assert.equal(push.mock.callCount(), 0, "the browser left the builder");
  assert.equal(document.querySelector("dialog")?.open, true, "the dialog closed");
  assert.equal(textOf(dialogAlert()), EXPORT_ERROR);
  assert.equal(resume()?.header.fullName, "Ada Lovelace", "the store's resume was cleared");
  await wait(AUTOSAVE_DELAY_MS);
  assert.deepEqual(savedResume(), saved, "the saved resume changed");
  await unmount();
});

// Closes the open delete dialog with its Cancel button.
const clickCancel = async () => {
  const cancel = [...(document.querySelector("dialog")?.querySelectorAll("button") ?? [])].find(
    (b) => textOf(b) === "Cancel",
  );
  assert.ok(cancel, "the dialog has no Cancel button");
  await act(async () => cancel.click());
  await settle();
};

// Closes the open delete dialog with Escape.
const escapeDialog = async () => {
  const dialog = document.querySelector("dialog");
  assert.ok(dialog, "no dialog was rendered");
  await pressEscape(dialog);
};

for (const [how, dismiss] of [
  ["Cancel", clickCancel],
  ["Escape", escapeDialog],
] as const) {
  test(`after a failed Export & delete, ${how} then Delete opens the dialog with no error`, async () => {
    failDownloads();
    const { container, unmount } = await renderFrame();
    await clickHeaderDelete(container);
    await act(async () => exportAndDeleteButton().click());
    await settle();
    assert.ok(dialogAlert(), "the failed export showed no error");

    await dismiss();
    await clickHeaderDelete(container);
    assert.equal(document.querySelector("dialog")?.open, true, "the dialog didn't open again");
    assert.equal(dialogAlert(), null, "the old error is still shown");
    await unmount();
  });
}

test("a second click on Export & delete before the page is left downloads nothing more and doesn't go to / again", async () => {
  const { names } = captureDownloads();
  const push = mock.method(router, "push", (href: string) => void pushed.push(href));
  const { container, type, unmount } = await renderFrame();
  await type("Ada Lovelace");
  await clickHeaderDelete(container);

  // Both clicks land before React re-renders, as a double-click can.
  const button = exportAndDeleteButton();
  await act(async () => {
    button.click();
    button.click();
  });
  await settle();
  assert.equal(names.length, 1, "the now-empty resume was downloaded as well");
  assert.match(names[0], /^resume-Ada-Lovelace-/);
  assert.equal(push.mock.callCount(), 1);
  assert.equal(document.querySelector("dialog")?.open, false, "the dialog stayed open while the page is left");
  await unmount();
});

test("a second click on the dialog's Delete before the page is left doesn't go to / again", async () => {
  const push = mock.method(router, "push", (href: string) => void pushed.push(href));
  const { container, unmount } = await renderFrame();
  await clickHeaderDelete(container);
  const remove = [...(document.querySelector("dialog")?.querySelectorAll("button") ?? [])].find(
    (b) => textOf(b) === "Delete",
  );
  assert.ok(remove, "the dialog has no Delete button");

  await act(async () => {
    remove.click();
    remove.click();
  });
  await settle();
  assert.equal(push.mock.callCount(), 1);
  assert.equal(document.querySelector("dialog")?.open, false, "the dialog stayed open while the page is left");
  await unmount();
});

// Clicks Start blank in the header's More menu.
const clickStartBlank = async (container: HTMLElement) => {
  const button = [...container.querySelectorAll("button")].find((b) => textOf(b) === "Start blank");
  assert.ok(button, "the header has no Start blank button");
  await act(async () => button.click());
  await settle();
};

test("clicking Start blank opens a dialog named Start a blank resume?, saying the resume will be cleared", async () => {
  const showModal = mock.method(window.HTMLDialogElement.prototype, "showModal");
  const { container, unmount } = await renderFrame();
  const dialog = dialogNamed("Start a blank resume?");
  assert.ok(dialog, "no Start a blank resume? dialog was rendered");
  assert.equal(dialog.open, false, "the dialog was open before the click");

  await clickStartBlank(container);
  assert.equal(showModal.mock.callCount(), 1);
  assert.equal(showModal.mock.calls[0].this, dialog, "showModal() opened another element");
  assert.equal(dialog.open, true);
  const name = document.getElementById(dialog.getAttribute("aria-labelledby") ?? "");
  assert.ok(name && dialog.contains(name), "the dialog's name isn't an element inside it");
  assert.equal(textOf(name), "Start a blank resume?");
  const description = document.getElementById(dialog.getAttribute("aria-describedby") ?? "");
  assert.ok(description && dialog.contains(description), "the dialog's description isn't an element inside it");
  assert.match(textOf(description), /^This clears the current resume from this browser/);
  assert.equal(dialogNamed("Delete this resume?")?.open, false, "the delete dialog opened too");
  await unmount();
});

// The preview's resume sheets, each holding the accent colour as a CSS variable.
const previewSheets = (container: HTMLElement) => {
  const preview = container.querySelector('section[aria-label="Preview"]');
  assert.ok(preview, "the frame has no Preview pane");
  return { preview, sheets: [...preview.querySelectorAll<HTMLElement>("[style*='--resume-accent']")] };
};

test("the start blank dialog's Start blank shows the empty resume in the preview, keeping the accent colour, and saves it", async () => {
  const saved = createExampleResume();
  saved.header.fullName = "Saved Name";
  saved.settings.accentColor = "#7A1F1F";
  localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify({ state: { resume: saved }, version: RESUME_STORE_VERSION }));
  const { container, resume, unmount } = await renderFrame();
  assert.match(textOf(previewSheets(container).preview), /Saved Name/, "the preview didn't show the saved resume");
  await clickStartBlank(container);
  const dialog = dialogNamed("Start a blank resume?");
  assert.ok(dialog?.open, "the dialog didn't open");

  const confirm = [...dialog.querySelectorAll("button")].find((b) => textOf(b) === "Start blank");
  assert.ok(confirm, "the dialog has no Start blank button");
  await act(async () => confirm.click());
  await settle();
  const empty = createEmptyResume();
  const blank = { ...empty, settings: { ...empty.settings, accentColor: "#7A1F1F" } };
  assert.equal(dialog.open, false, "the dialog stayed open");
  assert.deepEqual(resume(), blank, "the store doesn't hold the empty resume with the accent colour");
  const { preview, sheets } = previewSheets(container);
  assert.doesNotMatch(textOf(preview), /Saved Name/, "the preview still shows the old resume");
  assert.ok(sheets.length > 0, "the preview shows no resume");
  for (const sheet of sheets) assert.equal(sheet.style.getPropertyValue("--resume-accent"), "#7A1F1F");
  assert.deepEqual(pushed, [], "the browser left the builder");

  await wait(AUTOSAVE_DELAY_MS);
  assert.deepEqual(savedResume(), blank, "the empty resume wasn't saved");
  await unmount();
});

// The header's More button, which opens the menu holding Start blank.
const moreButton = (container: HTMLElement) => {
  const button = [...container.querySelectorAll("header button")].find((b) => textOf(b) === "More");
  assert.ok(button, "the header has no More button");
  return button;
};

test("the start blank dialog's Cancel closes it, leaves the resume and storage as they were, and focuses More", async () => {
  const { container, type, resume, unmount } = await renderFrame();
  await type("Jane Doe");
  await wait(AUTOSAVE_DELAY_MS);
  const before = structuredClone(resume());
  const savedBefore = localStorage.getItem(RESUME_STORAGE_KEY);
  await clickStartBlank(container);
  const dialog = dialogNamed("Start a blank resume?");
  assert.ok(dialog?.open, "the dialog didn't open");

  const cancel = [...dialog.querySelectorAll("button")].find((b) => textOf(b) === "Cancel");
  assert.ok(cancel, "the dialog has no Cancel button");
  await act(async () => cancel.click());
  await settle();
  assert.equal(dialog.open, false);
  // The menu item that opened the dialog is hidden with its menu, so close() can't focus it.
  assert.equal(document.activeElement, moreButton(container), "focus isn't on the More button");
  await wait(AUTOSAVE_DELAY_MS);
  assert.deepEqual(resume(), before, "the resume changed");
  assert.equal(localStorage.getItem(RESUME_STORAGE_KEY), savedBefore, "the saved resume changed");
  await unmount();
});

test("Escape closes the start blank dialog, leaves the resume and storage as they were, and focuses More", async () => {
  const { container, type, resume, unmount } = await renderFrame();
  await type("Jane Doe");
  await wait(AUTOSAVE_DELAY_MS);
  const before = structuredClone(resume());
  const savedBefore = localStorage.getItem(RESUME_STORAGE_KEY);
  await clickStartBlank(container);
  const dialog = dialogNamed("Start a blank resume?");
  assert.ok(dialog?.open, "the dialog didn't open");

  await pressEscape(dialog);
  assert.equal(dialog.open, false);
  assert.equal(document.activeElement, moreButton(container), "focus isn't on the More button");
  await wait(AUTOSAVE_DELAY_MS);
  assert.deepEqual(resume(), before, "the resume changed");
  assert.equal(localStorage.getItem(RESUME_STORAGE_KEY), savedBefore, "the saved resume changed");
  await unmount();
});

test("after the start blank dialog's Start blank, focus is on More", async () => {
  const { container, unmount } = await renderFrame();
  await clickStartBlank(container);
  const dialog = dialogNamed("Start a blank resume?");
  assert.ok(dialog?.open, "the dialog didn't open");

  const confirm = [...dialog.querySelectorAll("button")].find((b) => textOf(b) === "Start blank");
  assert.ok(confirm, "the dialog has no Start blank button");
  await act(async () => confirm.click());
  await settle();
  assert.equal(document.activeElement, moreButton(container), "focus isn't on the More button");
  await unmount();
});

test("importing a file exported by the app shows its content in the store and the preview", async () => {
  const { blobs } = captureDownloads();
  const { container, type, resume, fullName, unmount } = await renderFrame();
  await type("Ada Lovelace");
  await clickExportJson(container);
  const exported = await blobs[0].text();
  const expected = resume();

  await type("Someone Else");
  assert.ok(!textOf(container.querySelector('section[aria-label="Preview"]')).includes("Ada Lovelace"));

  const input = container.querySelector<HTMLInputElement>('input[type="file"][aria-label="Import JSON file"]');
  assert.ok(input, "the frame has no import file input");
  const picker = mock.method(window.HTMLInputElement.prototype, "click", () => {});
  const button = [...container.querySelectorAll("button")].find((b) => textOf(b) === "Import JSON");
  assert.ok(button, "the frame has no Import JSON button");
  await act(async () => button.click());
  assert.equal(picker.mock.callCount(), 1, "the button didn't open the file picker");

  const file = new File([exported], "resume.json", { type: "application/json" });
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  await act(async () => {
    input.dispatchEvent(new window.Event("change", { bubbles: true }));
  });
  await settle();
  await clickReplaceImport();

  assert.equal(fullName(), "Ada Lovelace");
  assert.deepEqual(resume(), expected);
  assert.ok(textOf(container.querySelector('section[aria-label="Preview"]')).includes("Ada Lovelace"));
  await unmount();
});

// Chooses `file` in the frame's hidden import input, as the browser's picker would.
const chooseFile = async (container: HTMLElement, file: File) => {
  const input = container.querySelector<HTMLInputElement>('input[type="file"][aria-label="Import JSON file"]');
  assert.ok(input, "the frame has no import file input");
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  await act(async () => {
    input.dispatchEvent(new window.Event("change", { bubbles: true }));
  });
  await settle();
};

// The import dialog, and its button named `label`.
const importDialog = () => dialogNamed("Replace your resume with this file?");
const importDialogButton = (label: string) => {
  const button = [...(importDialog()?.querySelectorAll("button") ?? [])].find((b) => textOf(b) === label);
  assert.ok(button, `the import dialog has no ${label} button`);
  return button;
};
// Clicks Replace in the import dialog, which a valid file opens.
const clickReplaceImport = async () => {
  const button = importDialogButton("Replace");
  await act(async () => button.click());
  await settle();
};

const alertText = (container: HTMLElement) => container.querySelector('[role="alert"]')?.textContent ?? null;
const previewText = (container: HTMLElement) => textOf(container.querySelector('section[aria-label="Preview"]'));

test("importing a resume that reuses the open education entry's id collapses the Education card and leaves focus alone", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [diliman] = resume()?.education.items ?? [];
  assert.ok(diliman, "the store has no education entries");
  await act(async () => educationButton(container, "Expand University of the Philippines Diliman · B.S. Computer Science").click());
  await settle();
  assert.ok(educationCard(container).querySelector("h3"), "the education form didn't open");
  const imported = createExampleResume();
  const [first] = imported.education.items;
  assert.ok(first && first.id === diliman.id, "the imported entry doesn't reuse the open entry's id");
  first.school = "Ateneo de Manila University";

  await chooseFile(container, new File([JSON.stringify(imported)], "resume.json"));
  await clickReplaceImport();
  const focused = document.activeElement;

  assert.equal(resume()?.education.items[0]?.school, "Ateneo de Manila University", "the import didn't replace the entry");
  assert.equal(educationCard(container).querySelectorAll("h3").length, 0, "an education form is still open after the import");
  assert.ok(educationButton(container, "Expand Ateneo de Manila University · B.S. Computer Science"), "the imported row isn't drawn");
  assert.ok(focused !== educationButton(container, "Add education"), 'the import moved focus to "Add education"');
  await unmount();
});

test("importing a resume that reuses the open reference's id collapses the References card and leaves focus alone", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [maria] = resume()?.references.items ?? [];
  assert.ok(maria, "the store has no reference entries");
  await act(async () => referencesButton(container, "Expand Maria Santos · Northwind Labs").click());
  await settle();
  assert.ok(referencesCard(container).querySelector("h3"), "the reference form didn't open");
  const imported = createExampleResume();
  const [first] = imported.references.items;
  assert.ok(first && first.id === maria.id, "the imported reference doesn't reuse the open reference's id");
  first.name = "Grace Hopper";

  await chooseFile(container, new File([JSON.stringify(imported)], "resume.json"));
  await clickReplaceImport();
  const focused = document.activeElement;

  assert.equal(resume()?.references.items[0]?.name, "Grace Hopper", "the import didn't replace the reference");
  assert.equal(referencesCard(container).querySelectorAll("h3").length, 0, "a reference form is still open after the import");
  assert.ok(referencesButton(container, "Expand Grace Hopper · Northwind Labs"), "the imported row isn't drawn");
  assert.ok(focused !== referencesButton(container, "Add reference"), 'the import moved focus to "Add reference"');
  await unmount();
});

test("importing a resume that reuses the open experience entry's id collapses the Experience card", async () => {
  const { container, resume, unmount } = await renderFrame();
  const [northwind] = resume()?.experience.items ?? [];
  assert.ok(northwind, "the store has no experience entries");
  await act(async () => experienceButton(container, "Expand Northwind Labs · Senior Frontend Engineer").click());
  await settle();
  assert.ok(experienceCard(container).querySelector("h3"), "the experience form didn't open");
  const imported = createExampleResume();
  const [first] = imported.experience.items;
  assert.ok(first && first.id === northwind.id, "the imported entry doesn't reuse the open entry's id");
  first.company = "Acme Corp";

  await chooseFile(container, new File([JSON.stringify(imported)], "resume.json"));
  await clickReplaceImport();

  assert.equal(resume()?.experience.items[0]?.company, "Acme Corp", "the import didn't replace the entry");
  assert.equal(experienceCard(container).querySelectorAll("h3").length, 0, "an experience form is still open after the import");
  assert.ok(experienceButton(container, "Expand Acme Corp · Senior Frontend Engineer"), "the imported row isn't drawn");
  await unmount();
});

test("editing an education entry's field autosaves it", async () => {
  const { container, unmount } = await renderFrame();
  await act(async () => educationButton(container, "Expand University of the Philippines Diliman · B.S. Computer Science").click());
  await settle();
  await typeInto(educationInput(container, "Dates"), "Jun 2012 – Apr 2016");

  await wait(AUTOSAVE_DELAY_MS);
  const saved = savedResume() as { education: { items: { dates: string }[] } } | null;
  assert.ok(saved, "nothing was saved");
  assert.equal(saved.education.items[0]?.dates, "Jun 2012 – Apr 2016", "the new dates weren't autosaved");
  await unmount();
});

test("a valid file opens the import dialog before anything changes", async () => {
  const { container, type, resume, unmount } = await renderFrame();
  await type("Ada Lovelace");
  await wait(AUTOSAVE_DELAY_MS);
  const before = structuredClone(resume());
  const savedBefore = localStorage.getItem(RESUME_STORAGE_KEY);
  assert.equal(importDialog()?.open, false, "the dialog was open before a file was chosen");
  const imported = createExampleResume();
  imported.header.fullName = "Grace Hopper";

  await chooseFile(container, new File([JSON.stringify(imported)], "resume.json"));
  assert.equal(importDialog()?.open, true, "the dialog didn't open");
  assert.deepEqual([...(importDialog()?.querySelectorAll("button") ?? [])].map(textOf), ["Cancel", "Export & import", "Replace"]);
  await wait(AUTOSAVE_DELAY_MS);
  assert.deepEqual(resume(), before, "the resume changed");
  assert.ok(previewText(container).includes("Ada Lovelace"), "the preview changed");
  assert.equal(localStorage.getItem(RESUME_STORAGE_KEY), savedBefore, "the saved resume changed");
  await unmount();
});

test("the import dialog's Cancel closes it, changes nothing and focuses Import JSON", async () => {
  const { container, type, resume, unmount } = await renderFrame();
  await type("Ada Lovelace");
  await wait(AUTOSAVE_DELAY_MS);
  const before = structuredClone(resume());
  const savedBefore = localStorage.getItem(RESUME_STORAGE_KEY);
  const imported = createExampleResume();
  imported.header.fullName = "Grace Hopper";
  await chooseFile(container, new File([JSON.stringify(imported)], "resume.json"));

  const cancel = importDialogButton("Cancel");
  await act(async () => cancel.click());
  await settle();
  assert.equal(importDialog()?.open, false, "the dialog stayed open");
  const importButton = [...container.querySelectorAll("header button")].find((b) => textOf(b) === "Import JSON");
  assert.equal(document.activeElement, importButton, "focus isn't on Import JSON");
  await wait(AUTOSAVE_DELAY_MS);
  assert.deepEqual(resume(), before, "the resume changed");
  assert.ok(previewText(container).includes("Ada Lovelace"), "the preview changed");
  assert.equal(localStorage.getItem(RESUME_STORAGE_KEY), savedBefore, "the saved resume changed");
  await unmount();
});

test("Escape closes the import dialog like Cancel, and Replace can't then apply the dropped file", async () => {
  const { container, type, resume, unmount } = await renderFrame();
  await type("Ada Lovelace");
  await wait(AUTOSAVE_DELAY_MS);
  const before = structuredClone(resume());
  const savedBefore = localStorage.getItem(RESUME_STORAGE_KEY);
  const imported = createExampleResume();
  imported.header.fullName = "Grace Hopper";
  await chooseFile(container, new File([JSON.stringify(imported)], "resume.json"));
  const dialog = importDialog();
  assert.ok(dialog?.open, "the dialog didn't open");

  await pressEscape(dialog);
  assert.equal(dialog.open, false);
  await wait(AUTOSAVE_DELAY_MS);
  assert.deepEqual(resume(), before, "the resume changed");
  assert.equal(localStorage.getItem(RESUME_STORAGE_KEY), savedBefore, "the saved resume changed");
  await unmount();
});

test("a file that isn't valid shows the alert and no import dialog", async () => {
  const { container, unmount } = await renderFrame();
  await chooseFile(container, new File(["not json {"], "resume.json"));
  assert.match(alertText(container) ?? "", /isn't valid JSON/);
  assert.equal(importDialog()?.open, false, "the dialog opened for an invalid file");
  await unmount();
});

test("importing a file that isn't JSON shows a friendly alert and leaves the resume and preview alone", async () => {
  const { container, type, resume, unmount } = await renderFrame();
  await type("Ada Lovelace");
  const before = structuredClone(resume());
  assert.equal(alertText(container), null, "an alert showed before any import");

  await chooseFile(container, new File(["not json {"], "resume.json"));
  assert.match(alertText(container) ?? "", /isn't valid JSON/);
  assert.deepEqual(resume(), before, "the resume changed");
  assert.ok(previewText(container).includes("Ada Lovelace"), "the preview changed");
  await unmount();
});

test("importing a file with the wrong shape names the problem, and a later valid import clears the alert", async () => {
  const { container, type, fullName, unmount } = await renderFrame();
  await type("Ada Lovelace");
  const invalid = createExampleResume();
  (invalid.header as { fullName: unknown }).fullName = 42;

  await chooseFile(container, new File([JSON.stringify(invalid)], "resume.json"));
  assert.match(alertText(container) ?? "", /full name/i);
  assert.equal(fullName(), "Ada Lovelace");

  const valid = createExampleResume();
  valid.header.fullName = "Grace Hopper";
  await chooseFile(container, new File([JSON.stringify(valid)], "resume.json"));
  await clickReplaceImport();
  assert.equal(alertText(container), null, "the alert stayed after a good import");
  assert.equal(fullName(), "Grace Hopper");
  await unmount();
});

test("importing a file from a newer schema version says so", async () => {
  const { container, resume, type, unmount } = await renderFrame();
  await type("Ada Lovelace");
  const before = structuredClone(resume());
  await chooseFile(container, new File([JSON.stringify({ ...createExampleResume(), schemaVersion: 3 })], "resume.json"));
  assert.match(alertText(container) ?? "", /newer version/);
  assert.deepEqual(resume(), before, "the resume changed");
  await unmount();
});

test("an import that finishes after the resume is deleted doesn't bring it back", async () => {
  const { container, type, resume, unmount } = await renderFrame();
  await type("Ada Lovelace");
  const imported = createExampleResume();
  imported.header.fullName = "Grace Hopper";
  // A slow file: its content arrives only when `finishRead` is called.
  let finishRead: (text: string) => void = () => {};
  const file = new File([""], "resume.json");
  file.text = () => new Promise<string>((resolve) => (finishRead = resolve));
  await chooseFile(container, file);

  await clickHeaderDelete(container);
  const dialog = dialogNamed("Delete this resume?");
  assert.ok(dialog?.open, "the dialog didn't open");
  const remove = [...dialog.querySelectorAll("button")].find((b) => textOf(b) === "Delete");
  assert.ok(remove, "the dialog has no Delete button");
  await act(async () => remove.click());
  await settle();
  assert.deepEqual(pushed, ["/"]);

  await act(async () => finishRead(JSON.stringify(imported)));
  await settle();
  await wait(AUTOSAVE_DELAY_MS);
  const empty = createEmptyResume();
  assert.deepEqual(resume(), empty, "the import replaced the deleted resume");
  assert.deepEqual(savedResume(), empty, "the import was saved after the delete");
  await unmount();
});

test("importing a file over 1 MB is refused with an alert, leaving the resume alone", async () => {
  const { container, resume, type, unmount } = await renderFrame();
  await type("Ada Lovelace");
  const before = structuredClone(resume());
  await chooseFile(container, new File([new Uint8Array(1024 * 1024 + 1)], "resume.json"));
  assert.match(alertText(container) ?? "", /1 MB/);
  assert.deepEqual(resume(), before, "the resume changed");
  await unmount();
});

test("before the store hydrates, the header makes no claim about saving", async () => {
  const BuilderHeader = modules["builder-header"].BuilderHeader as FunctionComponent<Record<string, unknown>>;
  const props = { appName: "Resumintly", saveStatus: "pending", onDelete() {}, onImportJson() {}, onExportJson() {}, onExportPdf() {}, onStartBlank() {} };
  const { container, unmount } = await renderInRouter(createElement(BuilderHeader, props));
  const header = container.querySelector("header");
  assert.doesNotMatch(textOf(header), /Saved|Saving|Not saved|Couldn't open|copy is kept/);
  assert.equal(header?.querySelector(".lucide-check"), null, "the pending status has a check icon");
  await unmount();
});

test("the Import JSON button's markup doesn't change with an import error, and no alert shows without one", async () => {
  const BuilderHeader = modules["builder-header"].BuilderHeader as FunctionComponent<Record<string, unknown>>;
  const props = { appName: "Resumintly", saveStatus: "saved", onDelete() {}, onImportJson() {}, onExportJson() {}, onExportPdf() {}, onStartBlank() {} };
  const importButton = (container: HTMLElement) => [...container.querySelectorAll("button")].find((b) => textOf(b) === "Import JSON")?.outerHTML;
  const expected =
    '<button type="button" aria-label="Import JSON" class="inline-flex h-9 items-center gap-2 rounded-xl px-4 text-sm font-medium max-lg:row-start-2 max-lg:h-auto max-lg:min-w-0 max-lg:flex-col max-lg:justify-center max-lg:gap-1.5 max-lg:rounded-2xl max-lg:px-0 max-lg:py-2.5 border border-border bg-surface hover:border-subtle"><svg';

  const plain = await renderInRouter(createElement(BuilderHeader, props));
  assert.ok(importButton(plain.container)?.startsWith(expected), "the Import JSON button's markup changed");
  assert.equal(plain.container.querySelector('[role="alert"]'), null);
  const without = importButton(plain.container);
  await plain.unmount();

  const failed = await renderInRouter(createElement(BuilderHeader, { ...props, importError: "Bad file" }));
  assert.equal(importButton(failed.container), without);
  assert.equal(alertText(failed.container), "Bad file");
  await failed.unmount();
});

const undoToastShown = (container: HTMLElement) => textOf(container).includes("Undo import");
const undoImportButton = (container: HTMLElement) =>
  [...container.querySelectorAll("button")].find((b) => textOf(b) === "Undo import");
const clickUndoImport = async (container: HTMLElement) => {
  const button = undoImportButton(container);
  assert.ok(button, "no Undo import button");
  await act(async () => button.click());
  await settle();
};
const focusedText = () => textOf(document.activeElement);
// Makes saving the resume itself fail, as a full localStorage would, while other keys still save.
const failResumeSaves = () => {
  const setItem = window.Storage.prototype.setItem;
  mock.method(window.Storage.prototype, "setItem", function (this: Storage, key: string, value: string) {
    if (key === RESUME_STORAGE_KEY) throw new DOMException("full", "QuotaExceededError");
    setItem.call(this, key, value);
  });
};

test("Replace backs up the previous resume and shows the Undo import toast for 10 seconds", async () => {
  const { container, type, resume, unmount } = await renderFrame();
  await type("Ada Lovelace");
  const before = structuredClone(resume());
  const imported = createExampleResume();
  imported.header.fullName = "Grace Hopper";
  await chooseFile(container, new File([JSON.stringify(imported)], "resume.json"));
  assert.equal(localStorage.getItem(RESUME_BACKUP_KEY), null, "a backup was written before Replace");
  await clickReplaceImport();

  const backup = localStorage.getItem(RESUME_BACKUP_KEY);
  assert.ok(backup, "no backup was written");
  assert.deepEqual(JSON.parse(backup), before);
  assert.deepEqual(resume(), imported);
  assert.ok(previewText(container).includes("Grace Hopper"));
  const toast = [...container.querySelectorAll('[role="status"]')].find((s) => textOf(s).includes("Resume imported."));
  assert.ok(toast, "the toast isn't inside a live region");
  assert.equal(toast.querySelector("button"), null, "the Undo import button is read out as part of the message");
  assert.ok(undoImportButton(container), "no Undo import button");
  assert.ok(!textOf(toast).includes("couldn't be backed up"), "the toast warned though the backup was written");

  await wait(9999);
  assert.ok(undoToastShown(container), "the toast went early");
  await wait(1);
  assert.ok(!undoToastShown(container), "the toast stayed");
  assert.ok(![...container.querySelectorAll('[role="status"]')].some((s) => textOf(s).includes("Resume imported.")));
  assert.equal(localStorage.getItem(RESUME_BACKUP_KEY), null, "the backup outlived the toast");
  await unmount();
});

test("a second import restarts the toast's 10 seconds, and Undo goes back to the resume from before the first", async () => {
  const { container, type, resume, unmount } = await renderFrame();
  await type("Ada Lovelace");
  const first = createExampleResume();
  first.header.fullName = "Grace Hopper";
  await chooseFile(container, new File([JSON.stringify(first)], "resume.json"));
  await clickReplaceImport();
  await wait(6000);
  const second = createExampleResume();
  second.header.fullName = "Alan Turing";
  await chooseFile(container, new File([JSON.stringify(second)], "resume.json"));
  await clickReplaceImport();
  assert.equal(JSON.parse(localStorage.getItem(RESUME_BACKUP_KEY) ?? "null").header.fullName, "Ada Lovelace");
  await wait(9999);
  assert.ok(undoToastShown(container), "the timer wasn't restarted");
  await clickUndoImport(container);
  assert.equal(resume()?.header.fullName, "Ada Lovelace");
  await unmount();
});

test("Cancel in the import dialog writes no backup and shows no toast", async () => {
  const { container, unmount } = await renderFrame();
  await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
  await act(async () => importDialogButton("Cancel").click());
  await settle();
  assert.equal(localStorage.getItem(RESUME_BACKUP_KEY), null);
  assert.ok(!undoToastShown(container));
  await unmount();
});


test("Undo import restores the previous resume in the store, preview and saved copy, and hides the toast", async () => {
  const { container, type, resume, unmount } = await renderFrame();
  await type("Ada Lovelace");
  await wait(AUTOSAVE_DELAY_MS);
  const before = structuredClone(resume());
  const imported = createExampleResume();
  imported.header.fullName = "Grace Hopper";
  await chooseFile(container, new File([JSON.stringify(imported)], "resume.json"));
  await clickReplaceImport();
  assert.ok(previewText(container).includes("Grace Hopper"));
  await wait(AUTOSAVE_DELAY_MS);
  assert.deepEqual(savedResume(), imported, "the import wasn't saved");
  await clickUndoImport(container);

  assert.deepEqual(resume(), before);
  assert.ok(previewText(container).includes("Ada Lovelace"));
  assert.ok(!previewText(container).includes("Grace Hopper"));
  // Saved at once, as the backup is already gone: a crash within the autosave delay would lose it.
  assert.deepEqual(savedResume(), before, "the previous resume wasn't saved right away");
  assert.equal(localStorage.getItem(RESUME_BACKUP_KEY), null, "the backup was kept");
  assert.ok(!undoToastShown(container), "the toast stayed");
  assert.equal(focusedText(), "Import JSON");
  await unmount();
});

test("Undo import works when the backup can't be written", async () => {
  const { container, type, resume, unmount } = await renderFrame();
  await type("Ada Lovelace");
  const before = structuredClone(resume());
  const imported = createExampleResume();
  imported.header.fullName = "Grace Hopper";
  await chooseFile(container, new File([JSON.stringify(imported)], "resume.json"));
  mock.method(window.Storage.prototype, "setItem", () => {
    throw new Error("storage is full");
  });
  await clickReplaceImport();
  assert.equal(localStorage.getItem(RESUME_BACKUP_KEY), null);
  assert.ok(
    textOf(container).includes("Your previous resume couldn't be backed up"),
    "the toast didn't say no backup was kept",
  );
  await clickUndoImport(container);
  assert.deepEqual(resume(), before);
  assert.ok(previewText(container).includes("Ada Lovelace"));
  assert.ok(!undoToastShown(container));
  await unmount();
});

test("focus in the toast stops its 10 seconds, which start again once focus leaves", async () => {
  const { container, unmount } = await renderFrame();
  await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
  await clickReplaceImport();
  const undo = undoImportButton(container);
  assert.ok(undo);
  await act(async () => undo.focus());
  await wait(30_000);
  assert.ok(undoToastShown(container), "the toast went while focused");
  await act(async () => undo.blur());
  await wait(9999);
  assert.ok(undoToastShown(container), "the 10 seconds didn't start again");
  await wait(1);
  assert.ok(!undoToastShown(container));
  await unmount();
});

test("the pointer over the toast stops its 10 seconds", async () => {
  const { container, unmount } = await renderFrame();
  await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
  await clickReplaceImport();
  const card = undoImportButton(container)?.parentElement;
  assert.ok(card);
  await act(async () => card.dispatchEvent(new window.MouseEvent("mouseover", { bubbles: true })));
  await wait(30_000);
  assert.ok(undoToastShown(container), "the toast went while hovered");
  await act(async () => card.dispatchEvent(new window.MouseEvent("mouseout", { bubbles: true, relatedTarget: document.body })));
  await wait(10_000);
  assert.ok(!undoToastShown(container));
  await unmount();
});

test("a second import while the pointer is over the toast keeps its 10 seconds stopped", async () => {
  const { container, unmount } = await renderFrame();
  await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
  await clickReplaceImport();
  const card = undoImportButton(container)?.parentElement;
  assert.ok(card);
  await act(async () => card.dispatchEvent(new window.MouseEvent("mouseover", { bubbles: true })));
  // Imported from the keyboard, so the pointer stays on the toast.
  await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
  await clickReplaceImport();
  await wait(30_000);
  assert.ok(undoToastShown(container), "the toast went while hovered");
  await unmount();
});

test("a second import while the toast shows replaces its message, so screen readers announce it again", async () => {
  const { container, unmount } = await renderFrame();
  const message = () => [...container.querySelectorAll('[role="status"]')].find((s) => textOf(s).includes("Resume imported."))?.firstElementChild;
  await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
  await clickReplaceImport();
  const first = message();
  assert.ok(first, "no message in the live region");
  await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
  await clickReplaceImport();
  const second = message();
  assert.ok(second, "no message in the live region");
  assert.notEqual(second, first, "the live region's content didn't change, so nothing is announced");
  await unmount();
});

test("Start blank while the toast shows ends the Undo and deletes the backup", async () => {
  const { container, type, unmount } = await renderFrame();
  await type("Ada Lovelace");
  await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
  await clickReplaceImport();
  assert.ok(localStorage.getItem(RESUME_BACKUP_KEY));
  await act(async () => dialogNamed("Start a blank resume?")?.querySelectorAll("button").forEach((b) => {
    if (textOf(b) === "Start blank") b.click();
  }));
  await settle();
  assert.ok(!undoToastShown(container), "Undo is still offered after Start blank");
  assert.equal(localStorage.getItem(RESUME_BACKUP_KEY), null);
  await unmount();
});

test("an edit to the imported resume ends the Undo, so it can't be thrown away", async () => {
  const { container, type, unmount } = await renderFrame();
  await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
  await clickReplaceImport();
  await type("Grace Hopper");
  assert.ok(!undoToastShown(container), "Undo is still offered after an edit");
  assert.equal(localStorage.getItem(RESUME_BACKUP_KEY), null);
  await unmount();
});

test("leaving the builder while the toast shows ends the Undo and deletes the backup", async () => {
  const { container, type, unmount } = await renderFrame();
  await type("Ada Lovelace");
  await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
  await clickReplaceImport();
  assert.ok(localStorage.getItem(RESUME_BACKUP_KEY));
  await unmount();
  assert.equal(localStorage.getItem(RESUME_BACKUP_KEY), null, "the backup outlived the builder");
});

test("closing or reloading the tab while the toast shows deletes the backup", async () => {
  const { container, type, unmount } = await renderFrame();
  await type("Ada Lovelace");
  await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
  await clickReplaceImport();
  assert.ok(localStorage.getItem(RESUME_BACKUP_KEY));
  await act(async () => void window.dispatchEvent(new window.Event("pagehide")));
  assert.equal(localStorage.getItem(RESUME_BACKUP_KEY), null, "the backup outlived the page");
  await unmount();
});

test("closing the tab after the toast has gone leaves storage alone", async () => {
  const { container, type, unmount } = await renderFrame();
  await type("Ada Lovelace");
  await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
  await clickReplaceImport();
  failResumeSaves();
  await clickUndoImport(container);
  await act(async () => void window.dispatchEvent(new window.Event("pagehide")));
  assert.ok(localStorage.getItem(RESUME_BACKUP_KEY), "the only saved copy was deleted");
  await unmount();
});

test("leaving the builder after an Undo that couldn't be saved keeps the backup", async () => {
  const { container, type, unmount } = await renderFrame();
  await type("Ada Lovelace");
  await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
  await clickReplaceImport();
  failResumeSaves();
  await clickUndoImport(container);
  await unmount();
  assert.ok(localStorage.getItem(RESUME_BACKUP_KEY), "the only saved copy was deleted");
});

test("when the restored resume can't be saved, Undo keeps the backup", async () => {
  const { container, type, resume, unmount } = await renderFrame();
  await type("Ada Lovelace");
  const before = structuredClone(resume());
  await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
  await clickReplaceImport();
  failResumeSaves();
  await clickUndoImport(container);
  assert.deepEqual(resume(), before);
  assert.deepEqual(JSON.parse(localStorage.getItem(RESUME_BACKUP_KEY) ?? "null"), before, "the only saved copy was deleted");
  await unmount();
});

test("when the backup leaves no room to save the import, the backup is dropped and the import saved", async () => {
  const { container, type, resume, unmount } = await renderFrame();
  await type("Ada Lovelace");
  const before = structuredClone(resume());
  const imported = createExampleResume();
  imported.header.fullName = "Grace Hopper";
  await chooseFile(container, new File([JSON.stringify(imported)], "resume.json"));
  // Storage holds the resume or the backup, not both.
  const setItem = window.Storage.prototype.setItem;
  mock.method(window.Storage.prototype, "setItem", function (this: Storage, key: string, value: string) {
    if (key === RESUME_STORAGE_KEY && this.getItem(RESUME_BACKUP_KEY) !== null) {
      throw new DOMException("full", "QuotaExceededError");
    }
    setItem.call(this, key, value);
  });
  await clickReplaceImport();
  assert.deepEqual(savedResume(), imported, "the import wasn't saved");
  assert.equal(localStorage.getItem(RESUME_BACKUP_KEY), null);
  assert.ok(textOf(container).includes("Your previous resume couldn't be backed up"), "the toast didn't say so");
  assert.ok(!textOf(container).includes("couldn't be saved"), "the toast said the saved import wasn't saved");
  await clickUndoImport(container);
  assert.deepEqual(resume(), before);
  await unmount();
});

test("when the import can't be saved even without the backup, the backup is kept", async () => {
  const { container, type, resume, unmount } = await renderFrame();
  await type("Ada Lovelace");
  await wait(AUTOSAVE_DELAY_MS);
  const before = structuredClone(resume());
  await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
  failResumeSaves();
  await clickReplaceImport();
  assert.deepEqual(JSON.parse(localStorage.getItem(RESUME_BACKUP_KEY) ?? "null"), before, "the backup was dropped for nothing");
  assert.ok(!textOf(container).includes("couldn't be backed up"), "the toast warned though the backup was kept");
  assert.ok(textOf(container).includes("Resume imported, but it couldn't be saved in this browser."), "the toast didn't say the import wasn't saved");
  await unmount();
});

test("when the last edits couldn't be saved, the backup is kept even if dropping it would save the import", async () => {
  const { container, type, resume, unmount } = await renderFrame();
  await type("Ada Lovelace");
  const before = structuredClone(resume());
  await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
  // The edited resume doesn't fit, and the import fits only without the backup.
  const setItem = window.Storage.prototype.setItem;
  mock.method(window.Storage.prototype, "setItem", function (this: Storage, key: string, value: string) {
    if (key === RESUME_STORAGE_KEY && (value.includes("Ada Lovelace") || this.getItem(RESUME_BACKUP_KEY) !== null)) {
      throw new DOMException("full", "QuotaExceededError");
    }
    setItem.call(this, key, value);
  });
  await clickReplaceImport();
  assert.deepEqual(JSON.parse(localStorage.getItem(RESUME_BACKUP_KEY) ?? "null"), before, "the only saved copy of the edits was dropped");
  assert.ok(textOf(container).includes("couldn't be saved in this browser"), "the toast didn't say the import wasn't saved");
  await unmount();
});

test("Export & import downloads the current resume first, then imports the file with a backup and the toast", async () => {
  mock.method(URL, "revokeObjectURL", () => {});
  const { container, type, resume, unmount } = await renderFrame();
  await type("Ada Lovelace");
  const before = structuredClone(resume());
  // The store's resume when the download started, and the blob the download was made from.
  const downloads: { resume: unknown }[] = [];
  mock.method(window.HTMLAnchorElement.prototype, "click", () => void downloads.push({ resume: structuredClone(resume()) }));
  const blobs: Blob[] = [];
  mock.method(URL, "createObjectURL", (blob: Blob) => {
    blobs.push(blob);
    return "blob:resume-1";
  });
  const imported = createExampleResume();
  imported.header.fullName = "Grace Hopper";
  await chooseFile(container, new File([JSON.stringify(imported)], "resume.json"));
  assert.equal(downloads.length, 0, "a file was downloaded before Export & import");

  await act(async () => importDialogButton("Export & import").click());
  await settle();
  assert.equal(downloads.length, 1, "the download didn't start once");
  assert.deepEqual(downloads[0].resume, before, "the store changed before the download started");
  assert.deepEqual(JSON.parse(await blobs[0].text()), before, "the file isn't the resume from before the import");
  assert.deepEqual(resume(), imported);
  assert.ok(previewText(container).includes("Grace Hopper"));
  assert.deepEqual(JSON.parse(localStorage.getItem(RESUME_BACKUP_KEY) ?? "null"), before);
  assert.ok(undoToastShown(container), "the toast didn't show");
  assert.equal(importDialog()?.open, false, "the dialog stayed open");
  await unmount();
});

test("when the export throws, Export & import changes nothing, writes no backup and says so in the dialog", async () => {
  const { container, type, resume, unmount } = await renderFrame();
  await type("Ada Lovelace");
  const before = structuredClone(resume());
  const imported = createExampleResume();
  imported.header.fullName = "Grace Hopper";
  await chooseFile(container, new File([JSON.stringify(imported)], "resume.json"));
  assert.equal(dialogAlert(), null, "the dialog shows an error before Export & import was clicked");
  failDownloads();

  await act(async () => importDialogButton("Export & import").click());
  await settle();
  assert.equal(importDialog()?.open, true, "the dialog closed");
  assert.equal(textOf(dialogAlert()), "Couldn't export your resume, so the file wasn't imported. Try again.");
  assert.deepEqual(resume(), before, "the resume changed");
  assert.ok(previewText(container).includes("Ada Lovelace"), "the preview changed");
  assert.equal(localStorage.getItem(RESUME_BACKUP_KEY), null, "a backup was written");
  assert.ok(!undoToastShown(container), "the toast showed");
  await unmount();
});

test("the toast's 10 seconds stop while a second import's dialog is open, so Undo still goes back to the first resume", async () => {
  const { container, type, resume, unmount } = await renderFrame();
  await type("Ada Lovelace");
  const first = createExampleResume();
  first.header.fullName = "Grace Hopper";
  await chooseFile(container, new File([JSON.stringify(first)], "resume.json"));
  await clickReplaceImport();
  const second = createExampleResume();
  second.header.fullName = "Alan Turing";
  await chooseFile(container, new File([JSON.stringify(second)], "resume.json"));
  await wait(30_000);
  assert.ok(undoToastShown(container), "the toast went while the dialog was open");
  assert.equal(JSON.parse(localStorage.getItem(RESUME_BACKUP_KEY) ?? "null")?.header.fullName, "Ada Lovelace", "the backup was deleted behind the dialog");
  await clickReplaceImport();
  await clickUndoImport(container);
  assert.equal(resume()?.header.fullName, "Ada Lovelace");
  await unmount();
});

test("cancelling a second import's dialog starts the toast's 10 seconds again", async () => {
  const { container, unmount } = await renderFrame();
  await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
  await clickReplaceImport();
  await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
  await wait(30_000);
  await act(async () => importDialogButton("Cancel").click());
  await settle();
  await wait(9999);
  assert.ok(undoToastShown(container), "the 10 seconds didn't start again");
  await wait(1);
  assert.ok(!undoToastShown(container));
  assert.equal(localStorage.getItem(RESUME_BACKUP_KEY), null);
  await unmount();
});

for (const [how, leave] of [
  ["closing the tab", async () => act(async () => void window.dispatchEvent(new window.Event("pagehide")))],
  ["leaving the builder", null],
] as const) {
  test(`${how} while an unsaved import shows its toast keeps the backup, the only saved copy of the last edits`, async () => {
    const { container, type, resume, unmount } = await renderFrame();
    failResumeSaves();
    await type("Ada Lovelace");
    const before = structuredClone(resume());
    await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
    await clickReplaceImport();
    if (leave) await leave();
    await unmount();
    assert.deepEqual(JSON.parse(localStorage.getItem(RESUME_BACKUP_KEY) ?? "null"), before, "the only saved copy of the edits was deleted");
  });
}

test("when Undo can't save the restored resume, it says so, and a later save deletes the kept backup", async () => {
  const { container, type, resume, unmount } = await renderFrame();
  await type("Ada Lovelace");
  await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
  await clickReplaceImport();
  let full = true;
  const setItem = window.Storage.prototype.setItem;
  mock.method(window.Storage.prototype, "setItem", function (this: Storage, key: string, value: string) {
    if (full && key === RESUME_STORAGE_KEY) throw new DOMException("full", "QuotaExceededError");
    setItem.call(this, key, value);
  });
  await clickUndoImport(container);
  assert.equal(resume()?.header.fullName, "Ada Lovelace");
  assert.equal(alertText(container), "Your previous resume is back, but it couldn't be saved in this browser.");
  assert.ok(localStorage.getItem(RESUME_BACKUP_KEY), "the only saved copy was deleted");

  full = false;
  await type("Ada King");
  await wait(AUTOSAVE_DELAY_MS);
  assert.equal((savedResume() as { header: { fullName: string } }).header.fullName, "Ada King");
  assert.equal(localStorage.getItem(RESUME_BACKUP_KEY), null, "the backup outlived a save of the restored resume");
  assert.equal(alertText(container), null, "the message stayed after the resume was saved");
  await unmount();
});

// Sets document.visibilityState, as switching apps or tabs does, and fires visibilitychange.
const setVisibility = async (state: DocumentVisibilityState) => {
  Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
  await act(async () => void document.dispatchEvent(new window.Event("visibilitychange")));
};

test("hiding the page while the toast shows deletes the backup, which is written again when it is shown", async () => {
  const { container, type, resume, unmount } = await renderFrame();
  try {
    await type("Ada Lovelace");
    const before = structuredClone(resume());
    await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
    await clickReplaceImport();
    await setVisibility("hidden");
    // A tab killed while hidden fires no pagehide, so nothing else would delete it.
    assert.equal(localStorage.getItem(RESUME_BACKUP_KEY), null, "the backup outlived the page being hidden");
    await setVisibility("visible");
    assert.deepEqual(JSON.parse(localStorage.getItem(RESUME_BACKUP_KEY) ?? "null"), before, "the backup wasn't written again");
    assert.ok(!textOf(container).includes("couldn't be backed up"));
    await clickUndoImport(container);
    assert.deepEqual(resume(), before);
  } finally {
    delete (document as { visibilityState?: unknown }).visibilityState;
    await unmount();
  }
});

test("a page restored from the back/forward cache while the toast shows writes the backup again", async () => {
  const { container, type, resume, unmount } = await renderFrame();
  await type("Ada Lovelace");
  const before = structuredClone(resume());
  await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
  await clickReplaceImport();
  await act(async () => void window.dispatchEvent(new window.Event("pagehide")));
  assert.equal(localStorage.getItem(RESUME_BACKUP_KEY), null);
  await act(async () => void window.dispatchEvent(new window.Event("pageshow")));
  assert.deepEqual(JSON.parse(localStorage.getItem(RESUME_BACKUP_KEY) ?? "null"), before, "the toast promises a backup that is gone");
  await unmount();
});

test("when the backup can't be written again on return, the toast says so", async () => {
  const { container, type, unmount } = await renderFrame();
  await type("Ada Lovelace");
  await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
  await clickReplaceImport();
  await act(async () => void window.dispatchEvent(new window.Event("pagehide")));
  const setItem = window.Storage.prototype.setItem;
  mock.method(window.Storage.prototype, "setItem", function (this: Storage, key: string, value: string) {
    if (key === RESUME_BACKUP_KEY) throw new DOMException("full", "QuotaExceededError");
    setItem.call(this, key, value);
  });
  await act(async () => void window.dispatchEvent(new window.Event("pageshow")));
  assert.ok(textOf(container).includes("Your previous resume couldn't be backed up"), "the toast still promises a backup");
  await unmount();
});

test("a resume handed over from the landing page opens as it is when none is saved", async () => {
  const session = window.sessionStorage;
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: session });
  const handed = { ...createEmptyResume(), header: { ...createEmptyResume().header, fullName: "Grace Hopper" } };
  session.setItem("resume:import", JSON.stringify(handed));
  try {
    assert.equal(localStorage.getItem(RESUME_STORAGE_KEY), null);
    const { container, resume, fullName, unmount } = await renderFrame();
    assert.equal(fullName(), "Grace Hopper");
    assert.deepEqual(resume(), handed);
    assert.ok(previewText(container).includes("Grace Hopper"));
    assert.equal(importDialog()?.open ?? false, false, "the import dialog opened");
    assert.equal(session.getItem("resume:import"), null, "the hand-off wasn't taken");
    assert.equal(localStorage.getItem(RESUME_BACKUP_KEY), null, "a backup was kept");
    assert.deepEqual(pushed, []);
    await unmount();
    assert.deepEqual(JSON.parse(localStorage.getItem(RESUME_STORAGE_KEY) ?? "null").state.resume, handed);
  } finally {
    session.clear();
    Reflect.deleteProperty(globalThis, "sessionStorage");
  }
});

// Runs `body` with `imported` handed over from the landing page and `saved` saved in this browser.
async function withLandingImport(
  saved: ReturnType<typeof createEmptyResume>,
  imported: ReturnType<typeof createEmptyResume>,
  body: (session: Storage) => Promise<void>,
) {
  const session = window.sessionStorage;
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: session });
  localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify({ state: { resume: saved }, version: RESUME_STORE_VERSION }));
  session.setItem("resume:import", JSON.stringify(imported));
  try {
    await body(session);
  } finally {
    session.clear();
    Reflect.deleteProperty(globalThis, "sessionStorage");
  }
}

const namedResume = (fullName: string) => {
  const resume = createEmptyResume();
  return { ...resume, header: { ...resume.header, fullName } };
};

test("a resume handed over from the landing page waits in the import dialog over a saved one", async () => {
  const saved = namedResume("Ada Lovelace");
  const handed = namedResume("Grace Hopper");
  await withLandingImport(saved, handed, async (session) => {
    const { container, resume, unmount } = await renderFrame();
    assert.ok(importDialog()?.open, "the import dialog didn't open");
    assert.deepEqual(resume(), saved, "the saved resume was replaced before the user confirmed");
    assert.ok(previewText(container).includes("Ada Lovelace"));
    assert.ok(!previewText(container).includes("Grace Hopper"));
    assert.equal(session.getItem("resume:import"), null, "the hand-off wasn't taken");
    assert.equal(localStorage.getItem(RESUME_BACKUP_KEY), null, "a backup was written before Replace");
    assert.deepEqual(savedResume(), saved);
    await unmount();
    assert.deepEqual(savedResume(), saved, "the saved resume changed");
  });
});

for (const [how, dismiss] of [
  [
    "Cancel",
    async () => {
      const button = importDialogButton("Cancel");
      await act(async () => button.click());
      await settle();
    },
  ],
  [
    "Escape",
    async () => {
      const dialog = importDialog();
      assert.ok(dialog);
      await pressEscape(dialog);
    },
  ],
] as const) {
  test(`${how} on a landing-page import keeps the saved resume and writes no backup`, async () => {
    const saved = namedResume("Ada Lovelace");
    await withLandingImport(saved, namedResume("Grace Hopper"), async () => {
      const { container, resume, unmount } = await renderFrame();
      await dismiss();
      assert.equal(importDialog()?.open ?? false, false, "the dialog stayed open");
      assert.deepEqual(resume(), saved);
      assert.ok(previewText(container).includes("Ada Lovelace"));
      assert.equal(localStorage.getItem(RESUME_BACKUP_KEY), null);
      assert.ok(!undoToastShown(container));
      await unmount();
      assert.deepEqual(savedResume(), saved);
    });
  });
}

test("Replace on a landing-page import backs up the saved resume, and Undo import restores it", async () => {
  const saved = namedResume("Ada Lovelace");
  const handed = namedResume("Grace Hopper");
  await withLandingImport(saved, handed, async () => {
    const { container, resume, unmount } = await renderFrame();
    await clickReplaceImport();
    assert.deepEqual(resume(), handed);
    assert.ok(previewText(container).includes("Grace Hopper"));
    const backup = localStorage.getItem(RESUME_BACKUP_KEY);
    assert.ok(backup, "no backup was written");
    assert.deepEqual(JSON.parse(backup), saved);
    assert.ok(undoToastShown(container), "no Undo import toast");
    await clickUndoImport(container);
    assert.deepEqual(resume(), saved);
    assert.deepEqual(savedResume(), saved);
    await unmount();
  });
});

test("under StrictMode, a landing-page import over a saved resume opens the import dialog once and keeps the saved one", async () => {
  const saved = namedResume("Ada Lovelace");
  await withLandingImport(saved, namedResume("Grace Hopper"), async (session) => {
    const { container, resume, unmount } = await renderFrame({ strict: true });
    assert.ok(importDialog()?.open, "the import dialog didn't open");
    assert.equal(document.querySelectorAll("dialog[open]").length, 1, "more than one dialog is open");
    assert.deepEqual(resume(), saved);
    assert.ok(previewText(container).includes("Ada Lovelace"));
    assert.equal(session.getItem("resume:import"), null, "the hand-off wasn't taken");
    await unmount();
    assert.deepEqual(savedResume(), saved, "the saved resume changed");
  });
});

test("under StrictMode, a landing-page import with no saved resume shows the handed resume", async () => {
  const handed = namedResume("Grace Hopper");
  const session = window.sessionStorage;
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: session });
  session.setItem("resume:import", JSON.stringify(handed));
  try {
    assert.equal(localStorage.getItem(RESUME_STORAGE_KEY), null);
    const { container, resume, unmount } = await renderFrame({ strict: true });
    assert.deepEqual(resume(), handed);
    assert.ok(previewText(container).includes("Grace Hopper"));
    assert.equal(importDialog()?.open ?? false, false, "the import dialog opened");
    assert.equal(session.getItem("resume:import"), null, "the hand-off wasn't taken");
    await unmount();
  } finally {
    session.clear();
    Reflect.deleteProperty(globalThis, "sessionStorage");
  }
});

test("when a second file is chosen while the first is read, Replace imports the second", async () => {
  const { container, fullName, unmount } = await renderFrame();
  const first = createExampleResume();
  first.header.fullName = "First File";
  let finishFirst = () => {};
  const firstRead = new Promise<void>((resolve) => (finishFirst = resolve));
  const slow = new File([JSON.stringify(first)], "first.json");
  Object.defineProperty(slow, "text", { value: async () => (await firstRead, JSON.stringify(first)) });
  const second = createExampleResume();
  second.header.fullName = "Grace Hopper";

  await chooseFile(container, slow);
  await chooseFile(container, new File([JSON.stringify(second)], "second.json"));
  await act(async () => finishFirst());
  await settle();
  await clickReplaceImport();
  assert.equal(fullName(), "Grace Hopper");
  await unmount();
});

// Every swatch the Style card shows, presets then Custom.
const accentSwatchNames = [...ACCENT_PRESETS.map((preset) => preset.name), "Custom"];

// The Style card's accent swatch with this name.
function accentSwatch(container: HTMLElement, name: string) {
  const buttons = container.querySelectorAll<HTMLButtonElement>('section[aria-label="Editor"] button[aria-pressed]');
  const button = [...buttons].find((b) => textOf(b) === name);
  assert.ok(button, `the Style card has no ${name} swatch`);
  return button;
}

test("choosing the Navy swatch turns the preview's name, headings and rules navy and keeps body text black", async () => {
  const { container, resume, unmount } = await renderFrame();
  const swatch = (name: string) => accentSwatch(container, name);
  // The example resume starts navy, so another preset goes first.
  await act(async () => swatch("Burgundy").click());
  await settle();
  assert.equal(resume()?.settings.accentColor, "#800020", "Burgundy didn't reach the store");
  await act(async () => swatch("Navy").click());
  await settle();

  assert.equal(resume()?.settings.accentColor, "#1F3A5F", "Navy didn't reach the store");
  for (const name of accentSwatchNames) {
    assert.equal(swatch(name).getAttribute("aria-pressed"), String(name === "Navy"), `${name}'s pressed state is wrong`);
  }
  const { preview, sheets } = previewSheets(container);
  assert.ok(sheets.length > 0, "the preview shows no resume");
  for (const sheet of sheets) assert.equal(sheet.style.getPropertyValue("--resume-accent"), "#1F3A5F");
  const name = preview.querySelector("header h1");
  assert.ok(name, "the preview has no name");
  assert.match(name.className, /\btext-resume-accent\b/, "the name is not in the accent colour");
  const heading = preview.querySelector("section h2");
  assert.ok(heading, "the preview has no section heading");
  assert.match(heading.className, /\btext-resume-accent\b/, "the heading is not in the accent colour");
  assert.match(heading.className, /\bborder-resume-accent\b/, "the heading's rule is not in the accent colour");
  const body = heading.nextElementSibling;
  assert.ok(body, "the section has no body");
  // Body text takes its colour from the nearest coloured ancestor: the resume's black ink.
  const coloured = body.closest('[class*="text-ink"], [class*="text-resume-accent"]');
  assert.ok(coloured, "the body text has no colour");
  assert.match(coloured.className, /\btext-ink\b/, "the body text is not black");
  await unmount();
});

test("after a reload, the accent swatch chosen before it is still selected", async () => {
  const first = await renderFrame();
  // The example resume starts navy, so Forest shows the choice was saved.
  await act(async () => accentSwatch(first.container, "Forest").click());
  await wait(AUTOSAVE_DELAY_MS);
  await first.unmount();

  const { container, resume, unmount } = await renderFrame();
  await settle();
  assert.equal(resume()?.settings.accentColor, "#1E5631", "the saved accent wasn't restored");
  for (const name of accentSwatchNames) {
    assert.equal(accentSwatch(container, name).getAttribute("aria-pressed"), String(name === "Forest"), `${name}'s pressed state is wrong after a reload`);
  }
  await unmount();
});

test("each accent preset swatch takes keyboard focus and chooses its colour when activated", async () => {
  const { container, resume, unmount } = await renderFrame();
  for (const { name, hex } of ACCENT_PRESETS) {
    const swatch = accentSwatch(container, name);
    assert.equal(swatch.type, "button", `${name} isn't a native button`);
    assert.equal(swatch.disabled, false, `${name} is disabled`);
    assert.notEqual(swatch.getAttribute("tabindex"), "-1", `${name} is skipped by Tab`);
    swatch.focus();
    assert.ok(document.activeElement === swatch, `${name} can't take focus`);
    // A browser fires click for Enter and Space on a focused native button; jsdom doesn't.
    await act(async () => swatch.click());
    await settle();
    assert.equal(resume()?.settings.accentColor, hex, `activating ${name} didn't choose its colour`);
    assert.equal(accentSwatch(container, name).getAttribute("aria-pressed"), "true", `${name} isn't pressed after activation`);
  }
  await unmount();
});

test("typing an invalid hex keeps it in the field with an error, leaving the store and the preview as they were", async () => {
  const { container, resume, unmount } = await renderFrame();
  const input = container.querySelector('section[aria-label="Editor"] input[aria-label="Accent colour hex"]');
  assert.ok(input instanceof window.HTMLInputElement, "the Editor pane has no accent hex field");
  const before = resume()?.settings.accentColor;
  assert.equal(before, "#1F3A5F", "the example resume isn't navy");

  await typeInto(input, "#12ab");
  await settle();
  assert.equal(input.value, "#12ab", "the field snapped back to the stored colour");
  assert.equal(resume()?.settings.accentColor, before, "the store took an invalid hex");
  for (const sheet of previewSheets(container).sheets) assert.equal(sheet.style.getPropertyValue("--resume-accent"), before);
  assert.equal(input.getAttribute("aria-describedby"), null, "a half-typed hex shows its error before the field is left");
  await act(async () => {
    input.focus();
    input.blur();
  });
  const error = document.getElementById(input.getAttribute("aria-describedby") ?? "");
  assert.ok(error, "the hex field isn't described by an error");
  assert.match(textOf(error), /hex colour/);
  assert.equal(input.getAttribute("aria-invalid"), "true");

  await act(async () => accentSwatch(container, "Forest").click());
  assert.equal(input.value, "#1E5631", "picking a preset didn't replace the invalid text");
  assert.equal(input.getAttribute("aria-describedby"), null, "the error stayed after picking a preset");
  await unmount();
});

test("typing a low-contrast hex stores it and shows a warning; a dark accent shows none", async () => {
  const { container, resume, unmount } = await renderFrame();
  const input = container.querySelector('section[aria-label="Editor"] input[aria-label="Accent colour hex"]');
  assert.ok(input instanceof window.HTMLInputElement, "the Editor pane has no accent hex field");
  assert.equal(input.getAttribute("aria-describedby"), null, "navy shows a warning");

  await typeInto(input, "#ffff00");
  await settle();
  assert.equal(resume()?.settings.accentColor, "#FFFF00", "a low-contrast colour wasn't stored");
  for (const sheet of previewSheets(container).sheets) assert.equal(sheet.style.getPropertyValue("--resume-accent"), "#FFFF00");
  const warning = document.getElementById(input.getAttribute("aria-describedby") ?? "");
  assert.ok(warning, "the hex field isn't described by a warning");
  assert.match(textOf(warning), /contrast/);
  assert.equal(input.getAttribute("aria-invalid"), null, "a warning marked the field invalid");

  await typeInto(input, "#1F3A5F");
  await settle();
  assert.equal(resume()?.settings.accentColor, "#1F3A5F");
  assert.equal(input.getAttribute("aria-describedby"), null, "#1F3A5F shows a warning");
  await unmount();
});

test("Custom opens the colour picker, and a colour chosen there updates the preview, the hex field and the store", async () => {
  const { container, resume, unmount } = await renderFrame();
  const picker = container.querySelector('section[aria-label="Editor"] input[type="color"][aria-label="Custom accent colour"]');
  assert.ok(picker instanceof window.HTMLInputElement, "the Editor pane has no custom colour picker");
  assert.equal(picker.value, "#1f3a5f", "the picker doesn't start at the stored colour");
  let opened = 0;
  // jsdom has no showPicker; a browser's opens the native colour dialog.
  Object.defineProperty(picker, "showPicker", { configurable: true, value: () => opened++ });
  await act(async () => accentSwatch(container, "Custom").click());
  assert.equal(opened, 1, "Custom didn't open the colour picker");

  await typeInto(picker, "#336699");
  await settle();
  assert.equal(resume()?.settings.accentColor, "#336699".toUpperCase(), "the picked colour wasn't stored");
  for (const sheet of previewSheets(container).sheets) assert.equal(sheet.style.getPropertyValue("--resume-accent"), "#336699".toUpperCase());
  const hex = container.querySelector('section[aria-label="Editor"] input[aria-label="Accent colour hex"]');
  assert.ok(hex instanceof window.HTMLInputElement, "the Editor pane has no accent hex field");
  assert.equal(hex.value, "#336699".toUpperCase(), "the hex field doesn't show the picked colour");
  assert.equal(accentSwatch(container, "Custom").getAttribute("aria-pressed"), "true", "Custom isn't pressed for a picked colour");
  await unmount();
});

test("a full 7-character invalid hex shows its error without leaving the field", async () => {
  const { container, unmount } = await renderFrame();
  const input = container.querySelector('section[aria-label="Editor"] input[aria-label="Accent colour hex"]');
  assert.ok(input instanceof window.HTMLInputElement, "the Editor pane has no accent hex field");
  await typeInto(input, "#1F3A5G");
  await settle();
  const error = document.getElementById(input.getAttribute("aria-describedby") ?? "");
  assert.ok(error, "the hex field isn't described by an error");
  assert.equal(error.getAttribute("role"), "alert");
  assert.equal(input.getAttribute("aria-invalid"), "true");
  await unmount();
});

test("typing the stored colour in lower case doesn't update the store", async () => {
  const { container, resume, unmount } = await renderFrame();
  const input = container.querySelector('section[aria-label="Editor"] input[aria-label="Accent colour hex"]');
  assert.ok(input instanceof window.HTMLInputElement, "the Editor pane has no accent hex field");
  const before = resume();
  await typeInto(input, "#1f3a5f");
  await settle();
  assert.equal(resume(), before, "re-typing the stored colour replaced the resume");
  assert.equal(input.value, "#1F3A5F");
  await unmount();
});

test("Custom opens the colour picker with a click when showPicker is missing or refused", async () => {
  const { container, unmount } = await renderFrame();
  const picker = container.querySelector('section[aria-label="Editor"] input[type="color"][aria-label="Custom accent colour"]');
  assert.ok(picker instanceof window.HTMLInputElement, "the Editor pane has no custom colour picker");
  let clicks = 0;
  picker.addEventListener("click", () => clicks++);
  await act(async () => accentSwatch(container, "Custom").click());
  assert.equal(clicks, 1, "Custom didn't click the picker without showPicker");

  Object.defineProperty(picker, "showPicker", {
    configurable: true,
    value: () => {
      throw new window.DOMException("Not allowed", "NotAllowedError");
    },
  });
  await act(async () => accentSwatch(container, "Custom").click());
  assert.equal(clicks, 2, "Custom didn't click the picker when showPicker threw");
  await unmount();
});

test("Custom opens the colour picker just below the Custom swatch, not at the top of the Editor pane", async () => {
  const { container, unmount } = await renderFrame();
  const pane = container.querySelector('section[aria-label="Editor"]');
  const picker = pane?.querySelector('input[type="color"][aria-label="Custom accent colour"]');
  assert.ok(picker instanceof window.HTMLInputElement, "the Editor pane has no custom colour picker");
  assert.ok(picker.classList.contains("sr-only"), "the picker isn't visually hidden");
  assert.equal(picker.tabIndex, -1, "the picker is in the Tab order");
  const box = picker.parentElement?.closest(".relative");
  assert.ok(box && box !== pane, "the picker is positioned against the whole Editor pane");
  const custom = accentSwatch(container, "Custom");
  assert.ok(box.contains(custom), "the picker's positioned box doesn't hold the Style card");
  // jsdom has no layout; a browser's measures the swatch against the picker's box.
  for (const [key, value] of [["offsetLeft", 120], ["offsetTop", 40], ["offsetHeight", 32]] as const) {
    Object.defineProperty(custom, key, { configurable: true, value });
  }
  let at: [string, string] | undefined;
  Object.defineProperty(picker, "showPicker", { configurable: true, value: () => (at = [picker.style.left, picker.style.top]) });
  await act(async () => custom.click());
  assert.deepEqual(at, ["120px", "72px"], "the picker didn't open below the Custom swatch");
  await unmount();
});

for (const [replacement, replace] of [
  ["importing a resume", async (container: HTMLElement) => {
    await chooseFile(container, new File([JSON.stringify(createExampleResume())], "resume.json"));
    await clickReplaceImport();
  }],
  ["starting blank", async (container: HTMLElement) => {
    await clickStartBlank(container);
    const confirm = [...(dialogNamed("Start a blank resume?")?.querySelectorAll("button") ?? [])].find((b) => textOf(b) === "Start blank");
    assert.ok(confirm, "the start blank dialog has no Start blank button");
    await act(async () => confirm.click());
    await settle();
  }],
] as const) {
  test(`${replacement} clears an invalid accent hex draft and its error`, async () => {
    const { container, resume, unmount } = await renderFrame();
    const hexField = () => {
      const input = container.querySelector('section[aria-label="Editor"] input[aria-label="Accent colour hex"]');
      assert.ok(input instanceof window.HTMLInputElement, "the Editor pane has no accent hex field");
      return input;
    };
    await typeInto(hexField(), "#12ab");
    await act(async () => {
      hexField().focus();
      hexField().blur();
    });
    assert.equal(hexField().getAttribute("aria-invalid"), "true", "the draft shows no error");

    await replace(container);
    assert.equal(hexField().value, resume()?.settings.accentColor, "the draft outlived the resume");
    assert.equal(hexField().getAttribute("aria-invalid"), null, "the error outlived the resume");
    await unmount();
  });
}

test("the Editor pane's accent colour card has the same markup as the card drawn from its Navy dummy data", async () => {
  const AccentColorEditorCard = modules["editor-accent-color-card"].AccentColorEditorCard as FunctionComponent<{
    presets: typeof ACCENT_PRESETS;
    selected: string;
    hexText: string;
    onSelectPreset: () => void;
    onCustom: () => void;
    onHexChange: () => void;
  }>;
  // useId hands each root its own ids, so the ids and the attributes pointing at them are left out.
  const withoutIds = (html: string) => html.replace(/ (id|for|aria-labelledby|aria-describedby|aria-controls)="[^"]*"/g, "");
  // The example resume is navy, as the dummy data the card was built against before it was wired.
  const { container, unmount } = await renderFrame();
  const wired = editorCard(container, "Style · Accent colour");
  const noop = () => {};
  const alone = await render(createElement(AccentColorEditorCard, { ...accentColorEditorFixtures.navy, onSelectPreset: noop, onCustom: noop, onHexChange: noop }));
  assert.equal(withoutIds(wired.outerHTML), withoutIds(aloneCard(alone.container)));
  await alone.unmount();
  await unmount();
});

test("choosing the accent swatch that is already selected leaves the stored resume as it was", async () => {
  const { container, resume, unmount } = await renderFrame();
  const before = resume();
  assert.equal(before?.settings.accentColor, "#1F3A5F", "the example resume isn't navy");
  await act(async () => accentSwatch(container, "Navy").click());
  await settle();
  assert.ok(resume() === before, "re-choosing Navy replaced the resume, so the preview splits again");
  await unmount();
});

test("a stored lowercase preset hex shows that preset's swatch as selected, and choosing it again changes nothing", async () => {
  const { container, resume, setSettings, unmount } = await renderFrame();
  await setSettings({ accentColor: "#1e5631" });
  await settle();
  for (const name of accentSwatchNames) {
    assert.equal(accentSwatch(container, name).getAttribute("aria-pressed"), String(name === "Forest"), `${name}'s pressed state is wrong`);
  }
  const before = resume();
  await act(async () => accentSwatch(container, "Forest").click());
  await settle();
  assert.ok(resume() === before, "re-choosing Forest rewrote the stored colour");
  await unmount();
});

test("choosing a preset after a custom accent replaces the custom accent", async () => {
  const { container, resume, setSettings, unmount } = await renderFrame();
  await setSettings({ accentColor: "#0E7490" });
  await settle();
  assert.equal(accentSwatch(container, "Custom").getAttribute("aria-pressed"), "true", "Custom isn't selected for a non-preset colour");
  await act(async () => accentSwatch(container, "Slate").click());
  await settle();
  assert.equal(resume()?.settings.accentColor, "#475569");
  assert.equal(accentSwatch(container, "Custom").getAttribute("aria-pressed"), "false", "Custom is still selected");
  await unmount();
});
