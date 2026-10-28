import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ReactElement } from "react";
import ts from "typescript";

type ButtonElement = ReactElement<{ type?: string; onClick?: () => void }>;
type ImportButton = (props: { onImport?: () => void }) => ButtonElement;

// Node can't load .tsx, so compile the component to a module under node_modules/.cache,
// where its React and lucide-react imports resolve, and call it like React would.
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

test("LandingImportButton calls onImport when clicked", async () => {
  const LandingImportButton = await loadImportButton();
  let calls = 0;
  const button = LandingImportButton({ onImport: () => calls++ });
  assert.equal(button.type, "button");
  assert.equal(button.props.type, "button");
  button.props.onClick?.();
  assert.equal(calls, 1);
});

test("LandingImportButton is a safe no-op without onImport", async () => {
  const LandingImportButton = await loadImportButton();
  const button = LandingImportButton({});
  assert.equal(typeof button.props.onClick, "function");
  assert.doesNotThrow(() => button.props.onClick?.());
});
