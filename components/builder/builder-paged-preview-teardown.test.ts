import { after, afterEach, beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { Previewer, registeredHandlers } from "pagedjs";
import { act, createElement, type FunctionComponent, type ReactNode } from "react";
import type { Resume } from "../../lib/resume-schema.ts";
import type { ResumeState } from "../../lib/resume-store.ts";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

// These tests run the real Paged.js, as what they check is what its teardown leaves behind.
// jsdom has no layout, so everything fits one page and pages only end at forced breaks.
const activeObservers = new Set<object>();
// The most pages seen still watched when another page starts being watched.
let mostWatched = 0;
Object.assign(globalThis, {
  Node: window.Node,
  NodeFilter: window.NodeFilter,
  getComputedStyle: window.getComputedStyle.bind(window),
  // Paged.js's queue waits for a frame between pages; setImmediate isn't mocked.
  requestAnimationFrame: (callback: () => void) => setImmediate(callback),
  // Stands in for jsdom's missing one, to count what each page leaves observed.
  ResizeObserver: class {
    observe() {
      mostWatched = Math.max(mostWatched, activeObservers.size);
      activeObservers.add(this);
    }
    disconnect() {
      activeObservers.delete(this);
    }
  },
});
// jsdom loads no fonts, so they are ready straight away, and there are none for Paged.js to load.
Object.defineProperty(document, "fonts", { value: Object.assign([], { ready: Promise.resolve() }) });
// Paged.js measures a page from its offset parent, which jsdom leaves null.
Object.defineProperty(window.HTMLElement.prototype, "offsetParent", {
  get(this: HTMLElement) {
    return this.parentElement;
  },
});

// jsdom's ranges have no boxes. A text inside data-text-spot has one there, "left,top": a stand-in
// for where a split left it, as jsdom lays nothing out and every content box is empty, at 0,0.
window.Range.prototype.getClientRects = function (this: Range) {
  const spot = this.startContainer.parentElement?.closest<HTMLElement>("[data-text-spot]")?.dataset.textSpot;
  if (!spot) return [] as unknown as DOMRectList;
  const [left, top] = spot.split(",").map(Number);
  return [{ left, top, width: 10, height: 10, right: left + 10, bottom: top + 10 }] as unknown as DOMRectList;
};

// Keeps the scroll listeners Paged.js puts on each page, by listener, as it removes some
// twice. React listens for scroll on its root, which doesn't count.
const scrollListeners = new Set<unknown>();
const { addEventListener, removeEventListener } = window.EventTarget.prototype;
window.EventTarget.prototype.addEventListener = function (
  this: EventTarget,
  ...args: Parameters<typeof addEventListener>
) {
  if (args[0] === "scroll" && this instanceof window.Element && this.matches(".pagedjs_page")) {
    scrollListeners.add(args[1]);
  }
  return addEventListener.apply(this, args);
};
window.EventTarget.prototype.removeEventListener = function (
  this: EventTarget,
  ...args: Parameters<typeof removeEventListener>
) {
  if (args[0] === "scroll") scrollListeners.delete(args[1]);
  return removeEventListener.apply(this, args);
};

const componentsDir = join(import.meta.dirname, "..");
const templateDir = join(componentsDir, "harvard-template");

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

const consoleError = mock.method(console, "error");
const rejections: unknown[] = [];
const onRejection = (reason: unknown) => void rejections.push(reason);

beforeEach(() => {
  mock.timers.enable({ apis: ["setTimeout"] });
  consoleError.mock.resetCalls();
  rejections.length = 0;
  process.on("unhandledRejection", onRejection);
});

afterEach(() => {
  process.off("unhandledRejection", onRejection);
  mock.timers.reset();
  localStorage.clear();
});

after(closeDom);

/** Asserts that no split logged an error or rejected. */
function assertNoErrors() {
  assert.deepEqual(rejections, []);
  assert.deepEqual(
    consoleError.mock.calls.map((call) => call.arguments),
    [],
  );
}

// Lets the pagination's promises settle.
const settle = () => act(() => new Promise<void>((resolve) => setImmediate(resolve)));

/**
 * Renders the preview of the store's resume with real Paged.js. Every section starts a new
 * page, so the resume splits into several. `sabotage` can break a split's paginator.
 */
async function renderRealPreview(sabotage?: (previewer: Previewer) => void) {
  const counts: (number | undefined)[] = [];
  let created = 0;
  let running = 0;
  const createPreviewer = () => {
    const previewer = new Previewer();
    created += 1;
    sabotage?.(previewer);
    const preview = previewer.preview.bind(previewer);
    previewer.preview = async (content, sheets, renderTo) => {
      running += 1;
      try {
        return await preview(content, [...sheets, { [window.location.href]: "section { break-before: page; }" }], renderTo);
      } finally {
        running -= 1;
      }
    };
    return previewer;
  };
  const onPageCountChange = (count: number | undefined) => void counts.push(count);
  let updateHeader: ResumeState["updateHeader"] | undefined;
  const Harness = () => {
    const resume = useResumeStore((state) => state.resume);
    updateHeader = useResumeStore((state) => state.updateHeader);
    const hydrated = useResumeStoreHydrated();
    return hydrated ? createElement(BuilderPagedPreview, { resume, createPreviewer, onPageCountChange }) : null;
  };
  const rendered = await render(createElement(ResumeStoreProvider, null, createElement(Harness)));

  /** Waits until no split is running, including one that follows an outdated split. */
  const finish = async () => {
    await settle();
    for (let turns = 0; running > 0; turns += 1) {
      assert.ok(turns < 10000, "the split never ended");
      await settle();
    }
    await settle();
  };
  /** Edits the resume and lets the re-split start, without waiting for it to end. */
  const edit = async (fullName: string) => {
    const update = updateHeader;
    assert.ok(update, "the store is not ready");
    await act(async () => update({ fullName }));
    await act(async () => mock.timers.tick(300));
  };
  await finish();
  return { ...rendered, counts, edit, finish, createdCount: () => created };
}

const headStyles = () => document.head.querySelectorAll("style").length;
const documentNodes = () => document.getElementsByTagName("*").length;

/** Asserts that one area of `pageCount` pages shows `name`, none of them still watched. */
function assertOnlyPagesOf(container: HTMLElement, pageCount: number, name: string) {
  assert.equal(container.querySelectorAll(".pagedjs_pages").length, 1, "not one pages area");
  assert.equal(container.querySelectorAll(".pagedjs_page").length, pageCount, "the sheets aren't the page count");
  assert.equal(activeObservers.size, 0, "resize observers outlived their split");
  assert.equal(scrollListeners.size, 0, "scroll listeners outlived their split");
  assert.equal(textOf(container.querySelector(".pagedjs_page header h1")), name);
}

/** Asserts that no pages, styles, observers or listeners are left of the preview. */
function assertNothingLeft(styles: number) {
  assert.equal(headStyles(), styles, "styles stayed in the head");
  assert.equal(document.querySelectorAll(".pagedjs_pages").length, 0, "a pages area stayed");
  assert.equal(activeObservers.size, 0, "resize observers stayed");
  assert.equal(scrollListeners.size, 0, "scroll listeners stayed");
}

// As seen in Chrome: Paged.js took a tall entry for display: none, because of an inline style
// it was given to break inside, so its heading's "avoid" landed on what follows the entry. A
// page break before that then selected the entry, emptied the page and repeated the entry.
test("an entry taller than a page still follows its heading, and what comes after it isn't taken for it", async () => {
  // jsdom has no Tailwind and lays nothing out: add the avoid rule and make the entry and its section tall.
  const style = document.createElement("style");
  style.textContent = ".break-inside-avoid { break-inside: avoid; }";
  document.head.append(style);
  const rect = window.HTMLElement.prototype.getBoundingClientRect;
  const isGiant = (element: Element) => textOf(element.querySelector("p.font-bold")) === "Northwind Labs";
  window.HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    const entry = this.tagName === "DIV" && this.classList.contains("break-inside-avoid") && isGiant(this);
    const section = this.tagName === "SECTION" && textOf(this.querySelector("h2")) === "Experience";
    return { ...rect.call(this), height: entry || section ? 2000 : 0 };
  };
  try {
    const { container, unmount } = await renderRealPreview();
    const entry = [...container.querySelectorAll(".pagedjs_page section > div")].find(isGiant);
    assert.ok(entry, "the tall entry is not on a page");
    assert.equal(entry.hasAttribute("data-undisplayed"), false, "the tall entry counts as not displayed");
    assert.equal(entry.getAttribute("data-previous-break-after"), "avoid", "the tall entry doesn't follow its heading");
    const afterHeading = [...container.querySelectorAll(".pagedjs_page [data-previous-break-after]")];
    assert.ok(afterHeading.length > 1);
    for (const block of afterHeading) {
      assert.equal(block.previousElementSibling?.tagName, "H2", `"${textOf(block).slice(0, 30)}" took a heading's avoid`);
    }
    await unmount();
  } finally {
    window.HTMLElement.prototype.getBoundingClientRect = rect;
    style.remove();
  }
});

// As seen in Chrome: a zoom change on finished pages ran Paged.js's resize handling, which
// threw an uncaught TypeError. A re-split handles edits, so nothing needs it after layout.
test("a page stops watching for resizes as soon as it is laid out", async () => {
  mostWatched = 0;
  const { container, unmount } = await renderRealPreview();
  assert.ok(container.querySelectorAll(".pagedjs_page").length > 1, "the resume didn't split into several pages");
  assert.equal(mostWatched, 0, "a page was still watched when the next one was laid out");
  assert.equal(activeObservers.size, 0, "a finished page is still watched");
  assert.equal(scrollListeners.size, 0, "a finished page still listens for scrolling");
  assertNoErrors();
  await unmount();
});

test("after 50 re-splits only the last pages remain, and nothing else has grown", async () => {
  const handlers = registeredHandlers.length;
  const { container, counts, edit, finish, unmount } = await renderRealPreview();
  const pageCount = counts.at(-1);
  assert.ok(pageCount && pageCount > 1, "the resume didn't split into several pages");

  await edit("Run 1");
  await finish();
  const styles = headStyles();
  const nodes = documentNodes();
  assert.ok(styles > 0, "Paged.js inserted no styles");

  for (let run = 2; run <= 50; run += 1) {
    await edit(`Run ${run}`);
    await finish();
    assert.equal(counts.at(-1), pageCount);
    assert.equal(headStyles(), styles, `the head's styles grew on run ${run}`);
    assert.equal(documentNodes(), nodes, `the document grew on run ${run}`);
    assertOnlyPagesOf(container, pageCount, `Run ${run}`);
  }

  assert.equal(counts.length, 51, "not every re-split reported its pages");
  assert.equal(registeredHandlers.length, handlers, "a split registered handlers");
  assertNoErrors();
  await unmount();
});

test("splits overtaken by edits leave nothing behind", async () => {
  const { container, counts, createdCount, edit, finish, unmount } = await renderRealPreview();
  const pageCount = counts.at(-1);
  assert.ok(pageCount);
  const styles = headStyles();
  const nodes = documentNodes();

  for (let run = 1; run <= 20; run += 1) {
    await edit(`Run ${run}`);
    await settle();
  }
  await finish();

  assert.ok(createdCount() > counts.length, "no split was overtaken");
  assert.equal(headStyles(), styles, "the head's styles grew");
  assert.equal(documentNodes(), nodes, "the document grew");
  assertOnlyPagesOf(container, pageCount, "Run 20");
  assertNoErrors();
  await unmount();
});

// Paged.js's layout, which its package doesn't export, by file.
const { default: PagedLayout } = (await import(join(import.meta.dirname, "../../node_modules/pagedjs/src/chunker/layout.js"))) as {
  default: { prototype: { findOverflow(rendered: Element): Range | undefined } };
};

// How many of the name's characters fit a page in the tests below.
const NAME_CHARS_PER_PAGE = 10;

// Splits `name` in the store's resume with real Paged.js, and returns each page's part of it. jsdom
// lays nothing out, so this stands in for Paged.js's overflow search alone: what is past
// NAME_CHARS_PER_PAGE in the name's text is past the page.
async function namePartsOnPages(name: string) {
  const { findOverflow } = PagedLayout.prototype;
  PagedLayout.prototype.findOverflow = (rendered) => {
    const text = rendered.querySelector("h1")?.firstChild;
    if (!text?.textContent || text.textContent.length <= NAME_CHARS_PER_PAGE) return undefined;
    const overflow = document.createRange();
    overflow.setStart(text, NAME_CHARS_PER_PAGE);
    overflow.setEndAfter(rendered.lastChild ?? rendered);
    return overflow;
  };
  try {
    const { container, edit, finish, unmount } = await renderRealPreview();
    await edit(name);
    await finish();
    const parts = [...container.querySelectorAll(".pagedjs_page h1")].map((h1) => textOf(h1));
    await unmount();
    return parts;
  } finally {
    PagedLayout.prototype.findOverflow = findOverflow;
  }
}

const inPageParts = (text: string) => text.match(new RegExp(`.{1,${NAME_CHARS_PER_PAGE}}`, "g"));

// As seen in Chrome: from the second page on, Paged.js looks for what is left of a text in the whole
// text to tell where the page broke, and in repeating text finds it too early. So a later page
// started before where the last one ended, repeating text, and it could come back to a place it
// had already started from, which it logs as "Layout repeated" before ending the split.
const nameTexts = [
  { kind: "repeating text that comes back to a place a page started from", name: "abc".repeat(16) },
  { kind: "repeating text after a different start", name: `e.com/${"x".repeat(42)}` },
  { kind: "text of a single repeated character", name: "漢".repeat(48) },
  { kind: "text that doesn't repeat", name: Array.from({ length: 48 }, (_, i) => String.fromCharCode(0x4e00 + i)).join("") },
];

for (const { kind, name } of nameTexts) {
  test(`pages resume where the last one ended in ${kind}`, async () => {
    assert.deepEqual(await namePartsOnPages(name), inPageParts(name));
    assertNoErrors();
  });
}

// As seen in Chrome: Paged.js adds a hyphen to a page's last line once it has measured the page. On
// a full line it wraps, with the line's last letter, past the page's foot, so the page hid text.
test("a page broken inside a word keeps its text as it is, with no hyphen added", async () => {
  const name = "abcdefghijklmnopqrstuvwxyz";
  assert.deepEqual(await namePartsOnPages(name), ["abcdefghij", "klmnopqrst", "uvwxyz"]);
  assertNoErrors();
});

// Where a split can fail: before it has a pages area, and once it has one.
// Changes the text of a split's last page as its layout ends, as a page that can't advance does:
// Paged.js doesn't reject then, it ends the split or skips ahead.
const changeLastPageText = (previewer: Previewer, change: (wrapper: HTMLElement) => void) => {
  const chunker = previewer.chunker as Previewer["chunker"] & { render(...args: unknown[]): Promise<unknown> };
  const render = chunker.render.bind(chunker);
  chunker.render = async (...args) => {
    const rendered = await render(...args);
    const wrapper = chunker.pages.at(-1)?.wrapper;
    if (wrapper) change(wrapper);
    return rendered;
  };
};

const failures: { when: string; sabotage: (previewer: Previewer) => void }[] = [
  {
    when: "while reading its styles",
    sabotage: (previewer) => Object.assign(previewer.polisher, { add: () => Promise.reject(new Error("bad styles")) }),
  },
  {
    when: "while laying out its pages",
    sabotage: (previewer) =>
      Object.assign(previewer.chunker, { loadFonts: () => Promise.reject(new Error("bad layout")) }),
  },
  {
    when: "by losing text",
    sabotage: (previewer) => changeLastPageText(previewer, (wrapper) => wrapper.replaceChildren()),
  },
  {
    when: "by repeating text",
    sabotage: (previewer) => changeLastPageText(previewer, (wrapper) => wrapper.append(wrapper.textContent)),
  },
  // As seen in Chrome: all the text is on the pages, but some of it in a page's next column,
  // past the right edge, where it doesn't show. Past the foot it wouldn't show properly either.
  {
    when: "by leaving text in a page's next column",
    sabotage: (previewer) => changeLastPageText(previewer, (wrapper) => (wrapper.dataset.textSpot = "5000,0")),
  },
  {
    when: "by leaving text past a page's foot",
    sabotage: (previewer) => changeLastPageText(previewer, (wrapper) => (wrapper.dataset.textSpot = "0,5000")),
  },
];

for (const { when, sabotage } of failures) {
  test(`50 splits failing ${when} leave no pages behind, and a later split brings them back`, async () => {
    const stylesBefore = headStyles();
    let failing = false;
    const { container, counts, edit, finish, unmount } = await renderRealPreview((previewer) => {
      if (failing) sabotage(previewer);
    });
    const pageCount = counts.at(-1);
    assert.ok(pageCount);
    const reported = counts.length;

    failing = true;
    await edit("Run 0");
    await finish();
    assertNothingLeft(stylesBefore);
    const nodes = documentNodes();
    for (let run = 1; run <= 50; run += 1) {
      await edit(`Run ${run}`);
      await finish();
      assertNothingLeft(stylesBefore);
      assert.equal(documentNodes(), nodes, `the document grew on run ${run}`);
    }

    assert.deepEqual(counts.slice(reported), Array(51).fill(undefined), "a failed split reported a page count");
    failing = false;
    await edit("Back");
    await finish();
    assertOnlyPagesOf(container, pageCount, "Back");
    assertNoErrors();
    await unmount();
  });

  test(`a first split failing ${when} leaves nothing behind`, async () => {
    const styles = headStyles();
    const { unmount } = await renderRealPreview(sabotage);

    assertNothingLeft(styles);
    assertNoErrors();
    await unmount();
  });
}

test("unmounting removes the pages, their observers and listeners, and the styles", async () => {
  const styles = headStyles();
  const { container, unmount } = await renderRealPreview();
  assert.ok(container.querySelectorAll(".pagedjs_page").length > 0);
  assert.ok(headStyles() > styles);

  await unmount();

  assertNothingLeft(styles);
  assertNoErrors();
});

test("unmounting during a split removes its pages and styles once it ends", async () => {
  const styles = headStyles();
  const { edit, finish, unmount } = await renderRealPreview();

  await edit("Ada");
  await unmount();
  await finish();

  assertNothingLeft(styles);
  assertNoErrors();
});
