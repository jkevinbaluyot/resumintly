import { after, afterEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { act, createElement, type FunctionComponent, type ReactNode } from "react";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

const componentsDir = join(import.meta.dirname, "..");
const templateDir = join(componentsDir, "harvard-template");

// The preview without the paginator it loads, so its import fails, as a chunk that can't load does.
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

// React logs the caught error.
const consoleError = mock.method(console, "error", () => {});

afterEach(() => localStorage.clear());
after(() => {
  consoleError.mock.restore();
  closeDom();
});

test("when the paginator can't load, the resume shows unsplit on a sheet and nothing around it breaks", async () => {
  const { container, unmount } = await render(
    createElement(
      ResumeStoreProvider,
      null,
      createElement("h2", null, "Around the preview"),
      createElement(BuilderPreview),
    ),
  );
  await act(() => new Promise<void>((resolve) => setImmediate(resolve)));
  await act(() => new Promise<void>((resolve) => setImmediate(resolve)));

  assert.ok(textOf(container).includes("Around the preview"));
  const name = container.querySelector("header h1");
  assert.equal(textOf(name), "Alex Rivera");
  assert.ok(name?.closest(".bg-paper"), "the resume shows on no sheet");
  assert.equal(container.querySelector("[aria-busy='true']"), null, "the preview is still loading");
  await unmount();
});
