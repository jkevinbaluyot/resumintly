import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime.js";
import { act, createElement, type FunctionComponent } from "react";
import { renderToString } from "react-dom/server";
import { createEmptyResume } from "../../lib/resume-schema.ts";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

const modules = await loadComponents([
  join(import.meta.dirname, "landing-import.tsx"),
  join(import.meta.dirname, "landing-import-button.tsx"),
  join(import.meta.dirname, "..", "use-resume-file-picker.tsx"),
]);
const LandingImport = modules["landing-import"].LandingImport as FunctionComponent;

after(closeDom);

// The paths the component sent the browser to through the App Router's router.
const pushed: string[] = [];
const router = {
  push: (href: string) => void pushed.push(href),
  replace: () => {},
  back: () => {},
  forward: () => {},
  refresh: () => {},
  prefetch: () => {},
  bfcacheId: "test",
};
const inRouter = () => createElement(AppRouterContext.Provider, { value: router }, createElement(LandingImport));

// A Storage that records every write, installed as sessionStorage (Node has none).
const writes: string[] = [];
const recordingStorage = {
  length: 0,
  clear: () => void writes.push("clear"),
  getItem: () => null,
  key: () => null,
  removeItem: (key: string) => void writes.push(`remove ${key}`),
  setItem: (key: string) => void writes.push(`set ${key}`),
} as Storage;
Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: recordingStorage });

const alertOf = (container: Element) => {
  const alert = container.querySelector('[role="alert"]');
  assert.ok(alert, "no alert region");
  return alert;
};

const inputOf = (container: Element) => {
  const input = container.querySelector<HTMLInputElement>('input[type="file"][aria-label="Import JSON file"]');
  assert.ok(input, "no import file input");
  return input;
};

const chooseFile = async (container: Element, file: File) => {
  const input = inputOf(container);
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  await act(async () => {
    input.dispatchEvent(new window.Event("change", { bubbles: true }));
  });
  await act(async () => {});
};

test("the alert region is empty before a file is chosen, in the prerender too", async () => {
  assert.match(renderToString(inRouter()), /<p[^>]*role="alert"[^>]*><\/p>/);
  const { container, unmount } = await render(inRouter());
  assert.equal(textOf(alertOf(container)), "");
  await unmount();
});

test("the Import JSON button opens the file picker", async () => {
  const { container, unmount } = await render(inRouter());
  const input = inputOf(container);
  let clicks = 0;
  input.addEventListener("click", () => clicks++);
  const button = [...container.querySelectorAll("button")].find((b) => textOf(b) === "Import JSON");
  assert.ok(button, "no Import JSON button");
  await act(async () => button.click());
  assert.equal(clicks, 1);
  await unmount();
});

test("a file that isn't JSON shows the friendly error and saves nothing", async () => {
  localStorage.clear();
  writes.length = 0;
  const { container, unmount } = await render(inRouter());
  const alert = alertOf(container);
  await chooseFile(container, new File(["not json"], "resume.json"));
  assert.equal(alertOf(container), alert, "the alert region was replaced, so the error isn't announced");
  assert.equal(textOf(alert), "This file isn't valid JSON. Choose a resume file exported from this app.");
  assert.equal(localStorage.length, 0, "something was saved to localStorage");
  assert.deepEqual(writes, [], "something was written to sessionStorage");
  assert.equal(inputOf(container).value, "");
  await unmount();
});

test("a file that isn't a resume names the problem, and a later bad pick replaces the error", async () => {
  const { container, unmount } = await render(inRouter());
  await chooseFile(container, new File([JSON.stringify({ schemaVersion: 1, personal: 5 })], "resume.json"));
  assert.notEqual(textOf(alertOf(container)), "");
  assert.equal(localStorage.length, 0);
  assert.deepEqual(writes, []);
  await chooseFile(container, new File(["still not json"], "again.json"));
  assert.match(textOf(alertOf(container)), /valid JSON/);
  await unmount();
});

const exported = { ...createEmptyResume(), header: { ...createEmptyResume().header, fullName: "Ada Lovelace" } };

test("a valid file is handed to the builder through sessionStorage and opens /builder", async () => {
  const stored = new Map<string, string>();
  const storage = { ...recordingStorage, setItem: (key: string, value: string) => void stored.set(key, value) } as Storage;
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: storage });
  pushed.length = 0;
  localStorage.clear();
  try {
    const { container, unmount } = await render(inRouter());
    await chooseFile(container, new File([JSON.stringify(exported)], "resume.json"));
    assert.deepEqual(pushed, ["/builder"]);
    assert.deepEqual(JSON.parse(stored.get("resume:import") ?? "null"), exported);
    assert.equal(textOf(alertOf(container)), "");
    assert.equal(localStorage.length, 0, "the landing page saved the resume itself");
    await unmount();
  } finally {
    Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: recordingStorage });
  }
});

test("when sessionStorage is blocked, a valid file shows an error and stays on /", async () => {
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    get: () => {
      throw new DOMException("Access denied", "SecurityError");
    },
  });
  pushed.length = 0;
  try {
    const { container, unmount } = await render(inRouter());
    await chooseFile(container, new File([JSON.stringify(exported)], "resume.json"));
    assert.deepEqual(pushed, []);
    assert.match(textOf(alertOf(container)), /Couldn't open this file in the builder/);
    await unmount();
  } finally {
    Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: recordingStorage });
  }
});

/** A resume file whose read waits until `finish` is called. */
const slowFile = (resume: unknown) => {
  let finish = () => {};
  const done = new Promise<void>((resolve) => (finish = resolve));
  const file = new File([JSON.stringify(resume)], "slow.json");
  Object.defineProperty(file, "text", { value: async () => (await done, JSON.stringify(resume)) });
  return { file, finish: () => act(async () => finish()) };
};

test("a file still being read when the page is left is neither handed over nor opened", async () => {
  writes.length = 0;
  pushed.length = 0;
  const { container, unmount } = await render(inRouter());
  const { file, finish } = slowFile(exported);
  await chooseFile(container, file);
  await unmount();
  await finish();
  assert.deepEqual(writes, [], "the resume was handed to a builder already open without it");
  assert.deepEqual(pushed, []);
});

test("when a second file is chosen while the first is read, only the second is handed over", async () => {
  const stored = new Map<string, string>();
  const storage = { ...recordingStorage, setItem: (key: string, value: string) => void stored.set(key, value) } as Storage;
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: storage });
  pushed.length = 0;
  try {
    const { container, unmount } = await render(inRouter());
    const first = slowFile({ ...exported, header: { ...exported.header, fullName: "First" } });
    await chooseFile(container, first.file);
    await chooseFile(container, new File([JSON.stringify(exported)], "second.json"));
    await first.finish();
    assert.deepEqual(pushed, ["/builder"]);
    assert.equal(JSON.parse(stored.get("resume:import") ?? "null").header.fullName, "Ada Lovelace");
    await unmount();
  } finally {
    Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: recordingStorage });
  }
});
