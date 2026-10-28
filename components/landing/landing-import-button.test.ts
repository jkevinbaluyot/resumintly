import { after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import { createElement, type FunctionComponent } from "react";
import ts from "typescript";

type ImportButton = FunctionComponent<{ onImport?: () => void }>;

// React DOM needs a document before it loads, and act() needs to know it runs in a test.
const dom = new JSDOM("<!doctype html><html><body></body></html>");
Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
const { act } = await import("react");
const { createRoot } = await import("react-dom/client");

// Node can't load .tsx, so compile the component to a module under node_modules/.cache,
// where its React and lucide-react imports resolve.
const loadImportButton = async (): Promise<ImportButton> => {
  const source = readFileSync(join(import.meta.dirname, "landing-import-button.tsx"), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  const dir = join(import.meta.dirname, "..", "..", "node_modules", ".cache", "landing-tests");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `landing-import-button-${process.pid}.mjs`);
  writeFileSync(file, outputText);
  try {
    const compiled = await import(file);
    return compiled.LandingImportButton;
  } finally {
    rmSync(file);
  }
};

const LandingImportButton = await loadImportButton();

after(() => dom.window.close());

// Render the button into a fresh container and return the button the user sees, named by its text.
const renderButton = async (props: { onImport?: () => void }) => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(createElement(LandingImportButton, props)));
  const button = [...container.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Import JSON");
  assert.ok(button, "no button named Import JSON");
  return { button, unmount: () => act(async () => root.unmount()) };
};

test("LandingImportButton calls onImport when clicked", async () => {
  let calls = 0;
  const { button, unmount } = await renderButton({ onImport: () => calls++ });
  assert.equal(button.type, "button");
  await act(async () => button.click());
  assert.equal(calls, 1);
  await unmount();
});

test("LandingImportButton is a safe no-op without onImport", async () => {
  const { button, unmount } = await renderButton({});
  assert.equal(button.disabled, false);
  await act(async () => button.click());
  await unmount();
});
