import assert from "node:assert/strict";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import { createElement, type FunctionComponent } from "react";
import ts from "typescript";
import type { Resume } from "../../lib/resume-schema.ts";

// React DOM needs a document before it loads, and act() needs to know it runs in a test.
const dom = new JSDOM("<!doctype html><html><body></body></html>");
Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
const { act } = await import("react");
const { createRoot } = await import("react-dom/client");

const sourceDir = import.meta.dirname;
const libDir = join(sourceDir, "..", "..", "lib");
const componentFiles = readdirSync(sourceDir).filter((file) => file.endsWith(".tsx"));

/** The source of every template component, by file name. */
export const templateSources = Object.fromEntries(
  componentFiles.map((file) => [file, readFileSync(join(sourceDir, file), "utf8")]),
);

// Node can't load .tsx, so compile every template component to a module under
// node_modules/.cache, where its React imports resolve. Imports of sibling template
// files are pointed at their compiled copies and `@/lib/*` imports at the lib sources;
// any other project import is left as is and fails to load, which keeps the template
// free of app imports (harvard-template.test.ts rejects store imports).
const loadTemplate = async () => {
  const dir = join(sourceDir, "..", "..", "node_modules", ".cache", `harvard-template-tests-${process.pid}`);
  mkdirSync(dir, { recursive: true });
  for (const file of componentFiles) {
    const { outputText } = ts.transpileModule(templateSources[file], {
      compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    });
    const rewritten = outputText
      .replace(/from "@\/components\/harvard-template\/([\w-]+)"/g, 'from "./$1.mjs"')
      .replace(/from "@\/lib\/([\w-]+)"/g, (_, name) => `from ${JSON.stringify(join(libDir, `${name}.ts`))}`);
    writeFileSync(join(dir, file.replace(/\.tsx$/, ".mjs")), rewritten);
  }
  try {
    return await import(join(dir, "harvard-template.mjs"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

const { HarvardTemplate } = (await loadTemplate()) as {
  HarvardTemplate: FunctionComponent<{ resume: Resume }>;
};

/** Renders the Harvard template for `resume` into a fresh container. */
export const renderTemplate = async (resume: Resume) => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(createElement(HarvardTemplate, { resume })));
  const unmount = async () => {
    await act(async () => root.unmount());
    container.remove();
  };
  return { container, unmount };
};

/** The visible text of an element, with whitespace collapsed. */
export const textOf = (element: Element | null) => {
  assert.ok(element, "element is missing");
  return (element.textContent ?? "").replace(/\s+/g, " ").trim();
};

/** Closes the shared jsdom window; call from an after() hook. */
export const closeDom = () => dom.window.close();
