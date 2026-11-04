import { after, afterEach, beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { registeredHandlers, type Chunker, type Layout, type PagedStylesheet, type Previewer } from "pagedjs";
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
  join(import.meta.dirname, "builder-resume-sheet.tsx"),
  join(componentsDir, "resume-store-provider.tsx"),
  ...readdirSync(templateDir)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(templateDir, file)),
]);
const BuilderPagedPreview = modules["builder-paged-preview"].BuilderPagedPreview as FunctionComponent<{
  resume: Resume;
  onPageCountChange?: (pageCount: number | undefined) => void;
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
 * A stand-in for Paged.js, which can't lay out pages in jsdom. Each run draws `pageCount`
 * pages holding the name it was given, and records that name and the stylesheets it was
 * given. With `hold`, runs wait for `release()`; with `fail`, they reject.
 */
function createFakePaginator({ hold = false, fail = false, pageCount = 1 } = {}) {
  const runs: string[] = [];
  const stylesheets: PagedStylesheet[][] = [];
  const waiting: (() => void)[] = [];
  const createPreviewer = (): Previewer => {
    let area: HTMLElement | undefined;
    const chunker: Chunker = {
      pages: [],
      total: 0,
      removePages: () => area?.replaceChildren(),
      destroy: () => area?.remove(),
    };
    return {
      chunker,
      polisher: { destroy: () => {} },
      preview: async (content, sheets, renderTo) => {
        const name = textOf(content.querySelector("header h1"));
        runs.push(name);
        stylesheets.push(sheets);
        area = document.createElement("div");
        area.className = "pagedjs_pages";
        chunker.pagesArea = area;
        for (let index = 0; index < pageCount; index += 1) {
          const element = document.createElement("div");
          element.className = "pagedjs_page";
          element.append(name);
          area.append(element);
          chunker.pages.push({ element, removeListeners: () => {} });
        }
        renderTo.append(area);
        if (hold) await new Promise<void>((resolve) => waiting.push(resolve));
        if (fail) throw new Error("layout failed");
        chunker.total = pageCount;
        return chunker;
      },
    };
  };
  const release = () => waiting.splice(0).forEach((resolve) => resolve());
  return { runs, stylesheets, createPreviewer, release };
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
async function renderPagedPreview(
  createPreviewer: () => Previewer,
  onPageCountChange?: (pageCount: number | undefined) => void,
) {
  let updateHeader: ResumeState["updateHeader"] | undefined;
  const Harness = () => {
    const resume = useResumeStore((state) => state.resume);
    updateHeader = useResumeStore((state) => state.updateHeader);
    const hydrated = useResumeStoreHydrated();
    return hydrated ? createElement(BuilderPagedPreview, { resume, createPreviewer, onPageCountChange }) : null;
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
  const source = container.querySelector("header h1")?.closest(".hidden");
  assert.equal(source, null, "the resume is hidden");
  assert.equal(textOf(container.querySelector("header h1")), "Alex Rivera");
  await unmount();
  await settle();
  process.off("unhandledRejection", onRejection);
  assert.deepEqual(rejections, []);
});

// The node that says whether the pages are outdated: the nearest one up from the pages area's parent.
const outdatedRoot = (container: HTMLElement) => container.querySelector(".group");

test("the pages are outdated from an edit until pages of the latest resume show", async () => {
  const paginator = createFakePaginator();
  const { container, type, unmount } = await renderPagedPreview(paginator.createPreviewer);
  assert.equal(outdatedRoot(container)?.hasAttribute("data-outdated"), false, "the first pages are outdated");

  await type("Ada");
  assert.equal(outdatedRoot(container)?.hasAttribute("data-outdated"), true, "an edit left the pages current");
  await wait(300);
  assert.equal(outdatedRoot(container)?.hasAttribute("data-outdated"), false, "the new pages are outdated");
  await unmount();
});

test("pages finished after a further edit stay outdated until that edit's pages show", async () => {
  const paginator = createFakePaginator({ hold: true });
  const { container, type, unmount } = await renderPagedPreview(paginator.createPreviewer);

  paginator.release();
  await settle();
  await type("Ad");
  await wait(300);
  await type("Ada");
  paginator.release();
  await settle();
  assert.equal(textOf(container.querySelector(".pagedjs_page")), "Ad");
  assert.equal(outdatedRoot(container)?.hasAttribute("data-outdated"), true, "pages of the last edit but one count as current");

  await wait(300);
  paginator.release();
  await settle();
  assert.equal(textOf(container.querySelector(".pagedjs_page")), "Ada");
  assert.equal(outdatedRoot(container)?.hasAttribute("data-outdated"), false);
  await unmount();
});

test("in print, a split in progress or outdated pages stay off the paper, and the resume prints instead", async () => {
  const paginator = createFakePaginator();
  const { container, unmount } = await renderPagedPreview(paginator.createPreviewer);
  const pages = pagesAreas(container)[0]?.parentElement;
  assert.ok(pages?.classList.contains("print:[&>div:not([data-shown])]:hidden!"));
  assert.ok(pages?.classList.contains("print:group-data-outdated:hidden"));
  const sheet = [...container.querySelectorAll("header h1")]
    .find((name) => !name.closest(".pagedjs_pages"))
    ?.closest(".bg-paper");
  assert.ok(sheet?.classList.contains("print:group-data-outdated:block"));
  await unmount();
});

// What the preview's pages node hides a pages area with until it is marked data-shown: out
// of flow and clipped, but still laid out, as Paged.js measures its pages; display: none
// would leave it nothing to measure.
const notShown = "[&>div:not([data-shown])]";
const hiddenPagesUtilities = ["absolute", "h-0", "overflow-hidden", "invisible"].map((utility) => `${notShown}:${utility}`);

test("the pages being split stay hidden and laid out until they replace what shows", async () => {
  const paginator = createFakePaginator({ hold: true });
  const { container, type, unmount } = await renderPagedPreview(paginator.createPreviewer);
  const [first] = pagesAreas(container);
  assert.ok(first, "the first split made no pages area");
  const pagesNode = first.parentElement;
  assert.ok(pagesNode);
  for (const utility of hiddenPagesUtilities) {
    assert.ok(pagesNode.classList.contains(utility), `the pages node has no ${utility}`);
  }

  // The first split: its pages are hidden, and the resume still shows.
  assert.equal(first.hasAttribute("data-shown"), false, "pages show before their split ended");
  assert.equal(container.querySelector("header h1")?.closest(".hidden"), null, "the resume is hidden");
  paginator.release();
  await settle();
  assert.equal(first.hasAttribute("data-shown"), true, "the finished pages don't show");
  const source = [...container.querySelectorAll("header h1")].find((name) => !name.closest(".pagedjs_pages"));
  assert.ok(source?.closest(".hidden"), "the resume still shows beside its pages");

  // A re-split: only the old pages show until the new ones replace them.
  await type("Ada");
  await wait(300);
  const areas = [...pagesAreas(container)];
  assert.equal(areas.length, 2);
  assert.deepEqual(
    areas.map((area) => area.hasAttribute("data-shown")),
    [true, false],
  );
  paginator.release();
  await settle();
  const [last, ...others] = pagesAreas(container);
  assert.deepEqual(others, []);
  assert.equal(last.hasAttribute("data-shown"), true, "the new pages don't show");
  assert.equal(textOf(last.querySelector(".pagedjs_page")), "Ada");
  await unmount();
});

/** Runs `check` with unhandled rejections collected, and returns them. */
async function rejectionsDuring(check: () => Promise<void>) {
  const rejections: unknown[] = [];
  const onRejection = (reason: unknown) => void rejections.push(reason);
  process.on("unhandledRejection", onRejection);
  try {
    await check();
    await settle();
  } finally {
    process.off("unhandledRejection", onRejection);
  }
  return rejections;
}

/** Asserts that the latest resume shows unsplit on screen, with no pages beside it. */
function assertResumeShowsUnsplit(container: HTMLElement, name: string) {
  assert.equal(container.querySelectorAll(".pagedjs_page").length, 0, "outdated pages still show");
  const source = container.querySelector("header h1");
  assert.equal(textOf(source), name);
  assert.equal(source?.closest(".hidden"), null, "the resume is hidden");
}

test("a paginator that can't be made rejects nothing and shows the latest resume instead of outdated pages", async () => {
  const paginator = createFakePaginator();
  let broken = false;
  const createPreviewer = () => {
    if (broken) throw new Error("no paginator");
    return paginator.createPreviewer();
  };
  const rejections = await rejectionsDuring(async () => {
    const { container, type, unmount } = await renderPagedPreview(createPreviewer);
    broken = true;
    await type("Ada");
    await wait(300);
    assertResumeShowsUnsplit(container, "Ada");
    assert.equal(pagesAreas(container).length, 0);

    // A later split still runs.
    broken = false;
    await type("Grace");
    await wait(300);
    assert.equal(textOf(container.querySelector(".pagedjs_page")), "Grace");
    assert.ok(
      [...container.querySelectorAll("header h1")].find((name) => !name.closest(".pagedjs_pages"))?.closest(".hidden"),
      "the resume still shows beside its pages",
    );
    await unmount();
  });
  assert.deepEqual(rejections, []);
});

test("a split that fails with a further edit pending keeps the pages until that edit's split", async () => {
  const good = createFakePaginator();
  const failing = createFakePaginator({ hold: true, fail: true });
  let splits = 0;
  const createPreviewer = () => {
    splits += 1;
    return splits === 2 ? failing.createPreviewer() : good.createPreviewer();
  };
  const { container, type, unmount } = await renderPagedPreview(createPreviewer);

  await type("Ada");
  await wait(300);
  await type("Grace");
  failing.release();
  await settle();
  assert.equal(textOf(container.querySelector(".pagedjs_page")), "Alex Rivera", "the pages left before the next split");

  await wait(300);
  assert.equal(textOf(container.querySelector(".pagedjs_page")), "Grace");
  await unmount();
});

test("a failure while measuring rejects nothing, leaves no measuring node and shows the latest resume", async () => {
  const paginator = createFakePaginator();
  const rect = window.HTMLElement.prototype.getBoundingClientRect;
  const rejections = await rejectionsDuring(async () => {
    const { container, type, unmount } = await renderPagedPreview(paginator.createPreviewer);
    const pagesNode = pagesAreas(container)[0].parentElement;
    assert.ok(pagesNode);
    window.HTMLElement.prototype.getBoundingClientRect = () => {
      throw new Error("no layout");
    };
    try {
      await type("Ada");
      await wait(300);
    } finally {
      window.HTMLElement.prototype.getBoundingClientRect = rect;
    }
    assert.equal(paginator.runs.length, 1, "a split ran with nothing measured");
    assertResumeShowsUnsplit(container, "Ada");
    assert.deepEqual([...pagesNode.children], [], "the measuring node stayed");
    await unmount();
  });
  assert.deepEqual(rejections, []);
});

test("unmounting while the fonts load runs no split", async () => {
  let fontsReady = () => {};
  const { ready } = document.fonts;
  Object.assign(document.fonts, { ready: new Promise<void>((resolve) => (fontsReady = resolve)) });
  let created = 0;
  const paginator = createFakePaginator();
  const createPreviewer = () => {
    created += 1;
    return paginator.createPreviewer();
  };
  try {
    const { container, unmount } = await renderPagedPreview(createPreviewer);
    assert.equal(created, 0, "a split ran before the fonts were ready");
    await unmount();
    fontsReady();
    await settle();
    assert.equal(created, 0, "a split ran after unmounting");
    assert.equal(container.querySelector("[style*='visibility: hidden']"), null);
  } finally {
    Object.assign(document.fonts, { ready });
  }
});

test("the page count is reported after each split that shows, not after an outdated one", async () => {
  const counts: (number | undefined)[] = [];
  const paginator = createFakePaginator({ hold: true, pageCount: 2 });
  const { type, unmount } = await renderPagedPreview(paginator.createPreviewer, (count) => counts.push(count));

  await type("Ada");
  await wait(300);
  // The first split ends after the edit, so its pages are outdated and not counted.
  paginator.release();
  await settle();
  assert.deepEqual(counts, []);
  paginator.release();
  await settle();
  assert.deepEqual(counts, [2]);
  await unmount();
});

test("a failed split of the latest edit reports no page count; an outdated one reports nothing", async () => {
  const counts: (number | undefined)[] = [];
  const paginator = createFakePaginator({ hold: true, fail: true, pageCount: 2 });
  const { type, unmount } = await renderPagedPreview(paginator.createPreviewer, (count) => counts.push(count));

  await type("Ada");
  await wait(300);
  // The first split fails after the edit, so it is outdated.
  paginator.release();
  await settle();
  assert.deepEqual(counts, []);
  paginator.release();
  await settle();
  assert.deepEqual(counts, [undefined]);
  await unmount();
});

// Checked as the count is reported, with no settling first: a resume hidden only by a later
// render would paint beside the pages that already show.
test("the resume is already hidden when the page count is reported", async () => {
  let isSourceHidden = (): boolean | undefined => undefined;
  const hiddenWhenReported: (boolean | undefined)[] = [];
  const paginator = createFakePaginator({ hold: true });
  const { container, unmount } = await renderPagedPreview(paginator.createPreviewer, () => {
    hiddenWhenReported.push(isSourceHidden());
  });
  isSourceHidden = () => {
    const source = [...container.querySelectorAll("header h1")].find((name) => !name.closest(".pagedjs_pages"));
    return source && source.closest(".hidden") !== null;
  };
  assert.equal(isSourceHidden(), false, "the resume is hidden before its pages are ready");

  paginator.release();
  await settle();
  assert.deepEqual(hiddenWhenReported, [true]);
  await unmount();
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

// The page rules the preview gives Paged.js, as one string.
const pageRules = (sheets: PagedStylesheet[]) => sheets.flatMap((sheet) => Object.values(sheet)).join("\n");

test("the pages are A4, with the resume's margins and a 'page / pages' footer", async () => {
  const paginator = createFakePaginator();
  const { unmount } = await renderPagedPreview(paginator.createPreviewer);

  const [sheets] = paginator.stylesheets;
  assert.ok(sheets, "the preview gave Paged.js no stylesheets");
  const css = pageRules(sheets);
  const page = css.match(/@page\s*\{([\s\S]*)\}/)?.[1] ?? "";
  assert.match(page, /size:\s*A4\s*;/, "the pages are not A4");
  assert.match(page, /margin:\s*17mm 19mm 16mm\s*;/, "the pages don't have the resume's margins");
  const footer = page.match(/@bottom-center\s*\{([^}]*)\}/)?.[1] ?? "";
  assert.match(footer, /content:\s*counter\(page\) " \/ " counter\(pages\)/, "the footer is not 'page / pages'");
  assert.match(footer, /font-size:\s*6\.5pt/, "the footer is not 6.5pt");
  assert.match(footer, /color:\s*var\(--ink-muted\)/, "the footer is not in the muted ink");
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b/i, "the page rules hard-code a colour");
  // Paged.js only honours "avoid" breaks before or after a block from the rules it is given.
  assert.match(css, /\.break-after-avoid\s*\{\s*break-after:\s*avoid/, "headings can end a page");
  await unmount();
});

test("each page is named 'Page n of N' and the resume it was split from is hidden", async () => {
  const paginator = createFakePaginator({ pageCount: 3 });
  const { container, unmount } = await renderPagedPreview(paginator.createPreviewer);

  const pages = [...container.querySelectorAll(".pagedjs_page")];
  assert.deepEqual(
    pages.map((page) => [page.getAttribute("role"), page.getAttribute("aria-label")]),
    [
      ["article", "Page 1 of 3"],
      ["article", "Page 2 of 3"],
      ["article", "Page 3 of 3"],
    ],
  );
  // Only the pages are read out, not the resume a second time.
  const source = [...container.querySelectorAll("header h1")].find((name) => !name.closest(".pagedjs_pages"));
  assert.ok(source, "the resume the pages were split from is gone");
  assert.ok(source.closest(".hidden"), "the resume the pages were split from still shows");
  await unmount();
});

test("until the first pages are ready, the resume shows on a blank A4 sheet", async () => {
  const paginator = createFakePaginator({ hold: true });
  const { container, unmount } = await renderPagedPreview(paginator.createPreviewer);

  const sheet = container.querySelector("header h1")?.closest(".bg-paper");
  assert.ok(sheet, "the resume shows on no sheet");
  for (const utility of ["w-[210mm]", "min-h-[297mm]", "px-[19mm]", "pt-[17mm]", "pb-[16mm]"]) {
    assert.ok(sheet.classList.contains(utility), `the sheet has no ${utility}`);
  }
  assert.equal(sheet.closest(".hidden"), null, "the sheet is hidden");
  paginator.release();
  await settle();
  await unmount();
});

test("a section taller than a page may break inside, so it starts where it falls; shorter blocks may not", async () => {
  // jsdom has no Tailwind and lays nothing out: add the avoid rule and make Experience taller than a page.
  const style = document.createElement("style");
  style.textContent = ".break-inside-avoid { break-inside: avoid; }";
  document.head.append(style);
  const rect = window.HTMLElement.prototype.getBoundingClientRect;
  window.HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    const tall = this.tagName === "SECTION" && textOf(this.querySelector("h2")) === "Experience";
    return { ...rect.call(this), height: tall ? 2000 : 1000 };
  };
  let content: Element | undefined;
  const paginator = createFakePaginator();
  const createPreviewer = () => {
    const previewer = paginator.createPreviewer();
    const preview = previewer.preview.bind(previewer);
    previewer.preview = (given, sheets, renderTo) => {
      content = given;
      return preview(given, sheets, renderTo);
    };
    return previewer;
  };
  try {
    const { unmount } = await renderPagedPreview(createPreviewer);
    assert.ok(content, "nothing was split");
    const breakInside = Object.fromEntries(
      [...content.querySelectorAll("section")].map((section) => [
        textOf(section.querySelector("h2")),
        window.getComputedStyle(section).breakInside,
      ]),
    );
    assert.deepEqual(breakInside, {
      Summary: "avoid",
      Education: "avoid",
      Experience: "auto",
      Skills: "avoid",
      References: "avoid",
    });
    assert.equal(content.isConnected, false, "the measured copy was left in the document");
    await unmount();
  } finally {
    window.HTMLElement.prototype.getBoundingClientRect = rect;
    style.remove();
  }
});

test("an entry taller than a page may break inside, so it splits across pages; the other entries may not", async () => {
  // As above: one experience entry, and so its section, are taller than a page.
  const style = document.createElement("style");
  style.textContent = ".break-inside-avoid { break-inside: avoid; }";
  document.head.append(style);
  const rect = window.HTMLElement.prototype.getBoundingClientRect;
  const isGiant = (element: Element) => textOf(element.querySelector("p.font-bold")) === "Northwind Labs";
  window.HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    const entry = this.tagName === "DIV" && this.classList.contains("break-inside-avoid") && isGiant(this);
    const section = this.tagName === "SECTION" && textOf(this.querySelector("h2")) === "Experience";
    return { ...rect.call(this), height: entry || section ? 2000 : 1000 };
  };
  let content: Element | undefined;
  const paginator = createFakePaginator();
  const createPreviewer = () => {
    const previewer = paginator.createPreviewer();
    const preview = previewer.preview.bind(previewer);
    previewer.preview = (given, sheets, renderTo) => {
      content = given;
      return preview(given, sheets, renderTo);
    };
    return previewer;
  };
  try {
    const { unmount } = await renderPagedPreview(createPreviewer);
    assert.ok(content, "nothing was split");
    const entries = [...content.querySelectorAll("section > div")].filter((entry) => entry.querySelector("p.font-bold"));
    const giant = entries.filter(isGiant);
    assert.equal(giant.length, 1, "the tall entry is not in the split copy");
    assert.deepEqual(
      giant.map((entry) => window.getComputedStyle(entry).breakInside),
      ["auto"],
      "the entry taller than a page can't break inside",
    );
    const others = entries.filter((entry) => !isGiant(entry));
    assert.ok(others.length > 0);
    for (const entry of others) {
      assert.equal(window.getComputedStyle(entry).breakInside, "avoid", `${textOf(entry.querySelector("p.font-bold"))} may split`);
    }
    await unmount();
  } finally {
    window.HTMLElement.prototype.getBoundingClientRect = rect;
    style.remove();
  }
});

// Paged.js's layout, which its package doesn't export, by file.
const { default: PagedLayout } = (await import(join(import.meta.dirname, "../../node_modules/pagedjs/src/chunker/layout.js"))) as {
  default: new (element: Element) => Layout & {
    findOverflow(rendered: Element, bounds: DOMRectReadOnly): Range | undefined;
  };
};

// Paged.js's own overflow search on `html`, a page's content whose content box ends at 100
// px, with the preview's handlers applied. jsdom lays nothing out, so each element's bounding
// box is given by data-box: "left,top,right,bottom". Returns the id of the element it starts at.
const overflowStart = (html: string) => {
  const area = document.createElement("div");
  Object.defineProperty(area, "offsetParent", { value: document.body });
  area.setAttribute("data-box", "0,0,100,100");
  area.innerHTML = html;
  const boxOf = (element: Element) => {
    const [left, top, right, bottom] = (element.getAttribute("data-box") ?? "").split(",").map(Number);
    return { left, top, right, bottom, width: right - left, height: bottom - top } as DOMRect;
  };
  for (const element of [area, ...area.querySelectorAll("*")]) element.getBoundingClientRect = () => boxOf(element);
  const rendered = area.firstElementChild;
  assert.ok(rendered, "the page has no content");
  const layout = new PagedLayout(area);
  // What Paged.js measures in CSS pixels: a gap to the next column wider than it is under zoom.
  layout.gap = 1089;
  // Paged.js's own handlers have no onPageLayout, and their constructors need a chunker.
  for (const { prototype } of registeredHandlers) {
    prototype.onPageLayout?.(document.createElement("div"), { node: area, equals: () => false }, layout);
  }
  const overflow = layout.findOverflow(rendered, boxOf(area));
  const start = overflow?.startContainer.childNodes[overflow.startOffset];
  return (start as Element | undefined)?.id;
};

// Paged.js measures the gap to the page's next column in CSS pixels but the page's boxes as
// shown, so under the preview's zoom it missed content that ran into that column, and the
// page hid it.
test("content in the page's next column is overflow, even when zoom shrinks the gap to it", () => {
  const start = overflowStart(
    `<div data-box="0,0,862,100"><p data-box="0,0,100,100"></p><p id="next" data-box="762,0,862,50"></p></div>`,
  );
  assert.equal(start, "next");
});

// As seen in Chrome: a blank location or date is an empty <p> with no width at the right
// end of its row, on the content box's edge. Paged.js looks inside a row that wraps across
// the page's foot, and must not take that <p> for content in the next column.
test("a blank field on the content box's right edge is not overflow", () => {
  const start = overflowStart(
    `<div data-box="0,0,862,100">` +
      `<div data-box="0,90,862,110"><p data-box="0,90,100,110"></p><p id="blank" data-box="100,90,100,90"></p></div>` +
      `<p id="next" data-box="762,10,862,50"></p>` +
      `</div>`,
  );
  assert.equal(start, "next");
});
