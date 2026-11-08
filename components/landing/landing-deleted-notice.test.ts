import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import { renderToString } from "react-dom/server";
import { DELETED_NOTICE_KEY } from "../../lib/deleted-notice.ts";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

const modules = await loadComponents([join(import.meta.dirname, "landing-deleted-notice.tsx")]);
const LandingDeletedNotice = modules["landing-deleted-notice"].LandingDeletedNotice as FunctionComponent;

after(closeDom);

const NOTICE = "Your resume was deleted from this browser.";

// Node has no sessionStorage: install `storage` (a getter, so a test can make it throw) for `run`.
const withSessionStorage = async (get: () => Storage, run: () => Promise<void>) => {
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, get });
  try {
    await run();
  } finally {
    delete (globalThis as { sessionStorage?: Storage }).sessionStorage;
  }
};

// A fresh in-memory Storage.
const memoryStorage = (entries: Record<string, string> = {}): Storage => {
  const items = new Map(Object.entries(entries));
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, String(value)),
  };
};

const statusOf = (container: Element) => {
  const status = container.querySelector('[role="status"]');
  assert.ok(status, "no live region");
  return status;
};

test("after a delete, the notice shows inside a live region that was there before it", async () => {
  const storage = memoryStorage({ [DELETED_NOTICE_KEY]: "1" });
  await withSessionStorage(
    () => storage,
    async () => {
      const { container, unmount } = await render(createElement(LandingDeletedNotice));
      const status = statusOf(container);
      await act(async () => {});
      assert.equal(statusOf(container), status, "the live region was replaced, so the notice isn't announced");
      assert.equal(textOf(status), NOTICE);
      assert.equal(storage.getItem(DELETED_NOTICE_KEY), null, "the flag wasn't cleared");
      await unmount();
    },
  );
});

test("the prerendered page has the empty live region, so the notice is announced when it arrives", async () => {
  const storage = memoryStorage({ [DELETED_NOTICE_KEY]: "1" });
  await withSessionStorage(
    () => storage,
    async () => {
      const html = renderToString(createElement(LandingDeletedNotice));
      assert.match(html, /<div[^>]*role="status"[^>]*><\/div>/);
      assert.equal(storage.getItem(DELETED_NOTICE_KEY), "1", "the flag was read during render");
    },
  );
});

test("the notice shows once: a reload after it shows nothing", async () => {
  const storage = memoryStorage({ [DELETED_NOTICE_KEY]: "1" });
  await withSessionStorage(
    () => storage,
    async () => {
      const first = await render(createElement(LandingDeletedNotice));
      await act(async () => {});
      assert.equal(textOf(statusOf(first.container)), NOTICE);
      await first.unmount();

      const second = await render(createElement(LandingDeletedNotice));
      await act(async () => {});
      assert.equal(textOf(statusOf(second.container)), "");
      await second.unmount();
    },
  );
});

test("a normal visit shows an empty live region", async () => {
  await withSessionStorage(
    () => memoryStorage(),
    async () => {
      const { container, unmount } = await render(createElement(LandingDeletedNotice));
      await act(async () => {});
      assert.equal(textOf(statusOf(container)), "");
      assert.equal(container.querySelector("button"), null);
      await unmount();
    },
  );
});

test("Dismiss hides the notice and moves focus to <main>", async () => {
  // The page renders <main tabIndex={-1}> after the notice.
  const main = document.createElement("main");
  main.tabIndex = -1;
  document.body.append(main);
  await withSessionStorage(
    () => memoryStorage({ [DELETED_NOTICE_KEY]: "1" }),
    async () => {
      const { container, unmount } = await render(createElement(LandingDeletedNotice));
      await act(async () => {});
      const dismiss = container.querySelector('button[aria-label="Dismiss notice"]');
      assert.ok(dismiss instanceof window.HTMLButtonElement, "no Dismiss notice button");
      assert.equal(dismiss.type, "button");
      for (const svg of dismiss.querySelectorAll("svg")) {
        assert.equal(svg.getAttribute("aria-hidden"), "true", "the dismiss icon isn't hidden from screen readers");
      }
      dismiss.focus();
      await act(async () => dismiss.click());
      assert.equal(textOf(statusOf(container)), "");
      assert.equal(container.querySelector("button"), null);
      assert.notEqual(document.activeElement, document.body, "focus fell to <body>");
      assert.equal(document.activeElement, main, "focus didn't move to <main>");
      await unmount();
    },
  );
  main.remove();
});

test("with sessionStorage blocked, the page renders without the notice and without errors", async () => {
  await withSessionStorage(
    () => {
      throw new DOMException("The operation is insecure.", "SecurityError");
    },
    async () => {
      const { container, unmount } = await render(createElement(LandingDeletedNotice));
      await act(async () => {});
      assert.equal(textOf(statusOf(container)), "");
      await unmount();
    },
  );
});
