import { after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import nodeModule from "node:module";
import { join } from "node:path";
import { createElement, type FunctionComponent, type ReactNode } from "react";
import { exampleResume } from "../../lib/example-resume.ts";
import { RESUME_STORAGE_KEY, RESUME_STORE_VERSION } from "../../lib/resume-storage.ts";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

const componentsDir = join(import.meta.dirname, "..");
const templateDir = join(componentsDir, "harvard-template");

// The paginator's import never finishes, as a chunk still on its way over a slow connection.
// Cast as the installed @types/node predates registerHooks, which Node 24 has.
type Resolved = { url: string; shortCircuit?: boolean };
type ResolveHook = (specifier: string, context: unknown, nextResolve: (specifier: string, context: unknown) => Resolved) => Resolved;
const { registerHooks } = nodeModule as unknown as { registerHooks: (hooks: { resolve: ResolveHook }) => { deregister: () => void } };
const hooks = registerHooks({
  resolve: (specifier, context, nextResolve) =>
    specifier === "./builder-paged-preview.mjs"
      ? { url: "data:text/javascript,await new Promise(() => {});", shortCircuit: true }
      : nextResolve(specifier, context),
});

const modules = await loadComponents([
  join(import.meta.dirname, "builder-preview.tsx"),
  join(import.meta.dirname, "builder-preview-boundary.tsx"),
  join(import.meta.dirname, "builder-resume-sheet.tsx"),
  join(import.meta.dirname, "builder-unsplit-resume.tsx"),
  join(componentsDir, "resume-store-provider.tsx"),
  ...readdirSync(templateDir)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(templateDir, file)),
]);
const BuilderPreview = modules["builder-preview"].BuilderPreview as FunctionComponent;
const ResumeStoreProvider = modules["resume-store-provider"].ResumeStoreProvider as FunctionComponent<{
  children: ReactNode;
}>;

afterEach(() => localStorage.clear());
after(() => {
  hooks.deregister();
  closeDom();
});

test("while the paginator loads, the saved resume shows on a sheet that prints, not a blank one", async () => {
  const resume = { ...exampleResume, header: { ...exampleResume.header, fullName: "Ada Lovelace" } };
  localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify({ state: { resume }, version: RESUME_STORE_VERSION }));
  const { container, unmount } = await render(createElement(ResumeStoreProvider, null, createElement(BuilderPreview)));

  const name = container.querySelector("header h1");
  assert.equal(textOf(name), "Ada Lovelace");
  const sheet = name?.closest(".bg-paper");
  assert.ok(sheet, "the resume shows on no sheet");
  assert.ok(sheet.classList.contains("print:[page:resume-sheet]"), "the sheet doesn't print on the resume's pages");
  assert.equal(container.querySelector("[aria-busy='true']"), null, "the preview is still a blank placeholder");
  await unmount();
});
