import assert from "node:assert/strict";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { afterEach } from "node:test";
import { JSDOM } from "jsdom";
import type { ReactElement } from "react";
import ts from "typescript";

// React DOM needs a document before it loads, and act() needs to know it runs in a test.
// The url gives the window a localStorage, where the store provider reads the saved resume.
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/" });
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  localStorage: dom.window.localStorage,
  IS_REACT_ACT_ENVIRONMENT: true,
});
const { act } = await import("react");
const { createRoot } = await import("react-dom/client");

const rootDir = join(import.meta.dirname, "..");
const libDir = join(rootDir, "lib");

/**
 * Loads `.tsx` components, which Node can't run, by compiling each to a module under
 * node_modules/.cache, where their package imports resolve. `@/components/*` imports are
 * pointed at the compiled copies (by file name, so every imported component must be in
 * `files`, lazily imported ones too) and `@/lib/*` imports at the lib sources. Returns
 * each module by file name without `.tsx`.
 */
export const loadComponents = async (files: readonly string[]): Promise<Record<string, Record<string, unknown>>> => {
  const dir = join(rootDir, "node_modules", ".cache", `component-tests-${process.pid}`);
  mkdirSync(dir, { recursive: true });
  const names = files.map((file) => basename(file, ".tsx"));
  files.forEach((file, index) => {
    const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
      compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    });
    const rewritten = outputText
      .replace(/from "@\/components\/(?:[\w-]+\/)*([\w-]+)"/g, 'from "./$1.mjs"')
      .replace(/import\("@\/components\/(?:[\w-]+\/)*([\w-]+)"\)/g, 'import("./$1.mjs")')
      // The App Router bundles next/dynamic as app-dynamic (next/dist/build/create-compiler-aliases.js).
      .replace(/from "next\/dynamic"/g, 'from "next/dist/shared/lib/app-dynamic.js"')
      // Outside a router, the Pages Router link renders a plain <a>; the App Router one needs Next.js's RSC client.
      .replace(/from "next\/link"/g, 'from "next/link.js"')
      // Node resolves only the file: the package has no exports map pointing next/navigation at it.
      .replace(/from "next\/navigation"/g, 'from "next/navigation.js"')
      .replace(/from "@\/lib\/([\w/-]+)"/g, (_, name) => `from ${JSON.stringify(join(libDir, `${name}.ts`))}`);
    writeFileSync(join(dir, `${names[index]}.mjs`), rewritten);
  });
  // Kept until the tests end, for the import() of a lazily loaded component.
  process.once("exit", () => rmSync(dir, { recursive: true, force: true }));
  const modules = await Promise.all(names.map((name) => import(join(dir, `${name}.mjs`))));
  return Object.fromEntries(names.map((name, index) => [name, modules[index]]));
};

// The unmount of every render() still mounted.
const mounted = new Set<() => Promise<void>>();

/**
 * Renders `element` into a fresh container. `unmount` may be called any number of times, and
 * the afterEach below calls it for every render a test leaves mounted.
 */
export const render = async (element: ReactElement) => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const unmount = async () => {
    if (!mounted.delete(unmount)) return;
    await act(async () => root.unmount());
    container.remove();
  };
  // Tracked before rendering, so a render that throws is cleaned up too.
  mounted.add(unmount);
  await act(async () => root.render(element));
  return { container, unmount };
};

/** Unmounts every render still mounted. */
export const cleanup = async () => {
  for (const unmount of [...mounted]) await unmount();
};

// A test that fails stops before its own `await unmount()`. Left mounted, its tree stays in the
// shared document, where later tests find it, fail too, and one of them once grew without bound.
// Each test file runs in its own process, so this hook covers every test of the file importing it.
afterEach(cleanup);

/** The visible text of an element, with whitespace collapsed. */
export const textOf = (element: Element | null) => {
  assert.ok(element, "element is missing");
  return (element.textContent ?? "").replace(/\s+/g, " ").trim();
};

/** Types into a controlled input as a user would: React only sees a value set past its own setter. */
export const typeInto = async (input: HTMLInputElement, value: string) => {
  const setValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  assert.ok(setValue, "jsdom inputs have no value setter");
  await act(async () => {
    setValue.call(input, value);
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
};

/** Types into a controlled textarea as a user would, as `typeInto` does for an input. */
export const typeIntoTextArea = async (textarea: HTMLTextAreaElement, value: string) => {
  const setValue = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value")?.set;
  assert.ok(setValue, "jsdom textareas have no value setter");
  await act(async () => {
    setValue.call(textarea, value);
    textarea.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
};

/** Closes the shared jsdom window; call from an after() hook. */
export const closeDom = () => dom.window.close();
