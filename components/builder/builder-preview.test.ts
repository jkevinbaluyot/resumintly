import { after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { JSDOM } from "jsdom";
import { createElement, type FunctionComponent, type ReactNode } from "react";
import ts from "typescript";
import { harvardResumeFixture } from "../../lib/harvard-fixture.ts";
import { RESUME_STORAGE_KEY, RESUME_STORE_VERSION } from "../../lib/resume-storage.ts";
import type { Resume } from "../../lib/resume-schema.ts";

// React DOM needs a document before it loads, and act() needs to know it runs in a test.
// The url gives the window a localStorage, where the provider reads the saved resume.
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/" });
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  localStorage: dom.window.localStorage,
  IS_REACT_ACT_ENVIRONMENT: true,
});
const { act } = await import("react");
const { createRoot } = await import("react-dom/client");

const componentsDir = join(import.meta.dirname, "..");
const libDir = join(componentsDir, "..", "lib");
const templateDir = join(componentsDir, "harvard-template");

// The preview, the store provider and the template components it renders, by source path.
const sourceFiles = [
  join(import.meta.dirname, "builder-preview.tsx"),
  join(componentsDir, "resume-store-provider.tsx"),
  ...readdirSync(templateDir)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(templateDir, file)),
];

// Node can't load .tsx, so compile the components to modules under node_modules/.cache,
// where their React and zustand imports resolve. Imports of these components are pointed
// at their compiled copies and `@/lib/*` imports at the lib sources.
const loadPreview = async () => {
  const dir = join(componentsDir, "..", "node_modules", ".cache", `builder-preview-tests-${process.pid}`);
  mkdirSync(dir, { recursive: true });
  for (const file of sourceFiles) {
    const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
      compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    });
    const rewritten = outputText
      .replace(/from "@\/components\/(?:[\w-]+\/)*([\w-]+)"/g, 'from "./$1.mjs"')
      .replace(/from "@\/lib\/([\w-]+)"/g, (_, name) => `from ${JSON.stringify(join(libDir, `${name}.ts`))}`);
    writeFileSync(join(dir, basename(file, ".tsx") + ".mjs"), rewritten);
  }
  try {
    const [preview, provider] = await Promise.all([
      import(join(dir, "builder-preview.mjs")),
      import(join(dir, "resume-store-provider.mjs")),
    ]);
    return { BuilderPreview: preview.BuilderPreview, ResumeStoreProvider: provider.ResumeStoreProvider };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

const { BuilderPreview, ResumeStoreProvider } = (await loadPreview()) as {
  BuilderPreview: FunctionComponent;
  ResumeStoreProvider: FunctionComponent<{ children: ReactNode }>;
};

afterEach(() => localStorage.clear());
after(() => dom.window.close());

// Saves `resume` where the store provider reads it back after mount.
const saveResume = (resume: Resume) =>
  localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify({ state: { resume }, version: RESUME_STORE_VERSION }));

// Renders the preview inside the store provider, after the saved resume is read back.
const renderPreview = async () => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () =>
    root.render(createElement(ResumeStoreProvider, null, createElement(BuilderPreview))),
  );
  const unmount = async () => {
    await act(async () => root.unmount());
    container.remove();
  };
  return { container, unmount };
};

const textOf = (element: Element | null) => {
  assert.ok(element, "element is missing");
  return (element.textContent ?? "").replace(/\s+/g, " ").trim();
};

test("the preview shows the store's name in its accent colour and the contact line in black", async () => {
  saveResume({
    ...harvardResumeFixture,
    settings: { ...harvardResumeFixture.settings, accentColor: "#7A1F1F" },
    header: {
      fullName: "Ada Lovelace",
      email: "ada@example.com",
      phone: "+44 20 7946 0000",
      location: "London",
      links: [],
    },
  });
  const { container, unmount } = await renderPreview();

  const root = container.firstElementChild;
  assert.ok(root instanceof window.HTMLElement, "the preview rendered nothing");
  assert.equal(root.style.getPropertyValue("--resume-accent"), "#7A1F1F");

  const name = container.querySelector("header h1");
  assert.ok(name, "the preview has no name");
  assert.equal(textOf(name), "Ada Lovelace");
  assert.match(name.className, /\btext-resume-accent\b/, "the name is not in the accent colour");

  const contact = container.querySelector("header p");
  assert.ok(contact, "the preview has no contact line");
  assert.equal(textOf(contact), "ada@example.com · +44 20 7946 0000 · London");
  // The contact line takes its colour from the nearest coloured ancestor: the sheet's black ink.
  const coloured = contact.closest('[class*="text-ink"], [class*="text-resume-accent"]');
  assert.ok(coloured, "the contact line has no colour");
  assert.match(coloured.className, /\btext-ink\b/, "the contact line is not black");
  assert.equal(coloured.tagName, "ARTICLE", "the contact line should inherit the sheet's colour");
  await unmount();
});

test("the preview shows the empty resume when nothing is saved", async () => {
  const { container, unmount } = await renderPreview();
  assert.equal(textOf(container.querySelector("header h1")), "");
  assert.equal(textOf(container.querySelector("header p")), "");
  assert.equal((container.firstElementChild as HTMLElement).style.getPropertyValue("--resume-accent"), "#000000");
  await unmount();
});
