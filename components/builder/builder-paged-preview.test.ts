import { after, afterEach, beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { Previewer } from "pagedjs";
import { act, createElement, type FunctionComponent, type ReactNode } from "react";
import type { Resume } from "../../lib/resume-schema.ts";
import type { ResumeState } from "../../lib/resume-store.ts";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

const componentsDir = join(import.meta.dirname, "..");
const templateDir = join(componentsDir, "harvard-template");

// jsdom loads no fonts, so they are ready straight away.
Object.defineProperty(document, "fonts", { value: { ready: Promise.resolve() } });

// The paged preview, the store provider and the template components.
const modules = await loadComponents([
  join(import.meta.dirname, "builder-paged-preview.tsx"),
  join(componentsDir, "resume-store-provider.tsx"),
  ...readdirSync(templateDir)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(templateDir, file)),
]);
const BuilderPagedPreview = modules["builder-paged-preview"].BuilderPagedPreview as FunctionComponent<{
  resume: Resume;
  createPreviewer?: () => Previewer;
}>;
const ResumeStoreProvider = modules["resume-store-provider"].ResumeStoreProvider as FunctionComponent<{
  children: ReactNode;
}>;
const useResumeStore = modules["resume-store-provider"].useResumeStore as <T>(selector: (state: ResumeState) => T) => T;
const useResumeStoreHydrated = modules["resume-store-provider"].useResumeStoreHydrated as () => boolean;

beforeEach(() => {
  mock.timers.enable({ apis: ["setTimeout"] });
});

afterEach(() => {
  mock.timers.reset();
  localStorage.clear();
});

after(closeDom);

/**
 * A stand-in for Paged.js, which can't lay out pages in jsdom. Each run draws one page
 * holding the name it was given, and records that name. With `hold`, runs wait for
 * `release()`; with `fail`, they reject.
 */
function createFakePaginator({ hold = false, fail = false } = {}) {
  const runs: string[] = [];
  const waiting: (() => void)[] = [];
  const createPreviewer = (): Previewer => {
    let area: HTMLElement | undefined;
    const chunker = {
      pages: [],
      total: 0,
      removePages: () => area?.replaceChildren(),
      destroy: () => area?.remove(),
    };
    return {
      chunker,
      polisher: { destroy: () => {} },
      preview: async (content, _stylesheets, renderTo) => {
        const name = textOf(content.querySelector("header h1"));
        runs.push(name);
        area = document.createElement("div");
        area.className = "pagedjs_pages";
        const page = document.createElement("div");
        page.className = "pagedjs_page";
        page.append(name);
        area.append(page);
        renderTo.append(area);
        if (hold) await new Promise<void>((resolve) => waiting.push(resolve));
        if (fail) throw new Error("layout failed");
        chunker.total = 1;
        return chunker;
      },
    };
  };
  const release = () => waiting.splice(0).forEach((resolve) => resolve());
  return { runs, createPreviewer, release };
}

// Lets the pagination's promises settle; setImmediate isn't mocked.
const settle = () => act(() => new Promise<void>((resolve) => setImmediate(resolve)));

// Advances the fake clock by `ms` and lets what it starts settle.
const wait = async (ms: number) => {
  await act(async () => mock.timers.tick(ms));
  await settle();
};

// Renders the paged preview of the store's resume, after the saved resume is read back,
// with a `type` function that sets the store's full name, as typing in the editor would.
async function renderPagedPreview(createPreviewer: () => Previewer) {
  let updateHeader: ResumeState["updateHeader"] | undefined;
  const Harness = () => {
    const resume = useResumeStore((state) => state.resume);
    updateHeader = useResumeStore((state) => state.updateHeader);
    const hydrated = useResumeStoreHydrated();
    return hydrated ? createElement(BuilderPagedPreview, { resume, createPreviewer }) : null;
  };
  const rendered = await render(createElement(ResumeStoreProvider, null, createElement(Harness)));
  await settle();
  const type = async (fullName: string) => {
    const update = updateHeader;
    assert.ok(update, "the store is not ready");
    await act(async () => update({ fullName }));
  };
  return { ...rendered, type };
}

const pagesAreas = (container: HTMLElement) => container.querySelectorAll(".pagedjs_pages");

test("the preview is split into pages once on mount", async () => {
  const paginator = createFakePaginator();
  const { container, unmount } = await renderPagedPreview(paginator.createPreviewer);

  assert.deepEqual(paginator.runs, ["Alex Rivera"]);
  assert.equal(pagesAreas(container).length, 1);
  await wait(1000);
  assert.equal(paginator.runs.length, 1, "the pages were split again with no edit");
  await unmount();
});

test("several edits in quick succession re-split the pages once, 300 ms after the last", async () => {
  const paginator = createFakePaginator();
  const { container, type, unmount } = await renderPagedPreview(paginator.createPreviewer);

  for (const name of ["A", "Ad", "Ada"]) {
    await type(name);
    await wait(100);
  }
  await wait(199);
  assert.deepEqual(paginator.runs, ["Alex Rivera"], "the pages were re-split before 300 ms passed");

  await wait(1);
  assert.deepEqual(paginator.runs, ["Alex Rivera", "Ada"]);
  // The old pages are gone; only the new ones show.
  assert.equal(pagesAreas(container).length, 1);
  assert.equal(textOf(container.querySelector(".pagedjs_page")), "Ada");

  await wait(1000);
  assert.equal(paginator.runs.length, 2, "the pages were re-split more than once");
  await unmount();
});

test("an edit during a split re-splits once that split ends, and only the latest pages show", async () => {
  const paginator = createFakePaginator({ hold: true });
  const { container, type, unmount } = await renderPagedPreview(paginator.createPreviewer);

  await type("Ada");
  await wait(300);
  // The first split is still running, so the next one waits for it.
  assert.deepEqual(paginator.runs, ["Alex Rivera"]);

  paginator.release();
  await settle();
  assert.deepEqual(paginator.runs, ["Alex Rivera", "Ada"]);
  paginator.release();
  await settle();
  assert.equal(pagesAreas(container).length, 1);
  assert.equal(textOf(container.querySelector(".pagedjs_page")), "Ada");
  await unmount();
});

test("a failed split leaves no pages behind, keeps the resume showing and rejects nothing", async () => {
  const rejections: unknown[] = [];
  const onRejection = (reason: unknown) => void rejections.push(reason);
  process.on("unhandledRejection", onRejection);
  const paginator = createFakePaginator({ fail: true });
  const { container, unmount } = await renderPagedPreview(paginator.createPreviewer);

  assert.equal(paginator.runs.length, 1);
  assert.equal(pagesAreas(container).length, 0, "the failed split's pages show");
  const source = container.querySelector("header h1")?.closest("[hidden]");
  assert.equal(source, null, "the resume is hidden");
  assert.equal(textOf(container.querySelector("header h1")), "Alex Rivera");
  await unmount();
  await settle();
  process.off("unhandledRejection", onRejection);
  assert.deepEqual(rejections, []);
});

test("unmounting drops a pending re-split and removes the pages", async () => {
  const paginator = createFakePaginator();
  const { container, type, unmount } = await renderPagedPreview(paginator.createPreviewer);

  await type("Ada");
  await unmount();
  await wait(1000);
  assert.equal(paginator.runs.length, 1);
  assert.equal(pagesAreas(container).length, 0);
});
