import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement, type FunctionComponent } from "react";
import type { Resume } from "../../lib/resume-schema.ts";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

const componentFiles = readdirSync(import.meta.dirname).filter((file) => file.endsWith(".tsx"));

/** The source of every template component, by file name. */
export const templateSources = Object.fromEntries(
  componentFiles.map((file) => [file, readFileSync(join(import.meta.dirname, file), "utf8")]),
);

// Only the template's own components are compiled, so an import of another project
// component fails to load. @/lib imports do load, so harvard-template.test.ts limits them
// to pure helpers and rejects store imports.
const modules = await loadComponents(componentFiles.map((file) => join(import.meta.dirname, file)));
const HarvardTemplate = modules["harvard-template"].HarvardTemplate as FunctionComponent<{ resume: Resume }>;
const HarvardInlineMarkdown = modules["harvard-inline-markdown"].HarvardInlineMarkdown as FunctionComponent<{
  text: string;
}>;

/** Renders the Harvard template for `resume` into a fresh container. */
export const renderTemplate = (resume: Resume) => render(createElement(HarvardTemplate, { resume }));

/** Renders `text` as inline Markdown into a fresh container. */
export const renderInlineMarkdown = (text: string) => render(createElement(HarvardInlineMarkdown, { text }));

export { closeDom, textOf };
