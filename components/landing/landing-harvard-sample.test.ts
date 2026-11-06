import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement, type FunctionComponent } from "react";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

const templateDir = join(import.meta.dirname, "..", "harvard-template");
const modules = await loadComponents([
  join(import.meta.dirname, "landing-harvard-sample.tsx"),
  ...readdirSync(templateDir)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(templateDir, file)),
]);
const LandingHarvardSample = modules["landing-harvard-sample"].LandingHarvardSample as FunctionComponent;

after(closeDom);

test("the sample shows the example resume through the Harvard template", async () => {
  const { container, unmount } = await render(createElement(LandingHarvardSample));
  const text = textOf(container);
  for (const shown of ["Alex Rivera", "Summary", "Education", "Experience", "Skills", "References", "github.com/arivera"]) {
    assert.ok(text.includes(shown), `the sample does not show "${shown}"`);
  }
  assert.ok(container.querySelector(".font-display.text-resume-accent"), "the name is not styled by the template");
  await unmount();
});

test("the sample adds no headings or links to the page", async () => {
  const { container, unmount } = await render(createElement(LandingHarvardSample));
  assert.equal(container.querySelector("h1, h2, h3, h4, h5, h6"), null);
  assert.equal(container.querySelector("a"), null);
  await unmount();
});

// jsdom has no layout, so the browser check is by hand: the sheet fits a 320px wide page
// without a horizontal scrollbar, and is cut off at the bottom of the first A4 page.
test("the sample is one cropped A4 sheet, scaled down, and left out of print", async () => {
  const { container, unmount } = await render(createElement(LandingHarvardSample));
  const sheet = container.firstElementChild;
  assert.ok(sheet, "the sample rendered nothing");
  for (const utility of ["w-[210mm]", "h-[297mm]", "overflow-hidden", "bg-paper", "[zoom:0.29]", "sm:[zoom:0.6]", "print:hidden"]) {
    assert.ok(sheet.classList.contains(utility), `the sheet has no ${utility}`);
  }
  await unmount();
});

// The sample is a picture of a resume, so screen readers skip it and keyboard focus can't enter it.
test("the sample is hidden from assistive tech and can't take focus", async () => {
  const { container, unmount } = await render(createElement(LandingHarvardSample));
  const sheet = container.firstElementChild;
  assert.equal(sheet?.getAttribute("aria-hidden"), "true");
  assert.ok(sheet?.hasAttribute("inert"), "the sample is not inert");
  await unmount();
});
