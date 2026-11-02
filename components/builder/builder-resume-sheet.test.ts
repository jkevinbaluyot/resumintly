import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, type FunctionComponent, type ReactNode } from "react";
import { closeDom, loadComponents, render } from "../test-dom.ts";

const modules = await loadComponents([join(import.meta.dirname, "builder-resume-sheet.tsx")]);
const BuilderResumeSheet = modules["builder-resume-sheet"].BuilderResumeSheet as FunctionComponent<{
  className?: string;
  children?: ReactNode;
}>;

after(closeDom);

const print = (event: "beforeprint" | "afterprint") => act(async () => void window.dispatchEvent(new window.Event(event)));

// jsdom lays nothing out: the page is 1000px high and each block as high as its id says.
const blockHeight = (element: HTMLElement) => (element.id === "tall" ? 2000 : element.id === "short" ? 100 : 1000);

// As seen in Chrome: a section taller than a page moved whole to the next printed page, leaving
// most of the first one blank, where the split pages have no such gap.
test("in print only, blocks taller than a page may break, even on a sheet hidden on screen", async () => {
  const { getBoundingClientRect } = window.HTMLElement.prototype;
  window.HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    return { ...getBoundingClientRect.call(this), height: blockHeight(this) };
  };
  try {
    const { container, unmount } = await render(
      createElement(
        BuilderResumeSheet,
        { className: "hidden" },
        createElement(
          "div",
          null,
          createElement("section", { id: "tall", className: "break-inside-avoid" }),
          createElement("section", { id: "short", className: "break-inside-avoid" }),
        ),
      ),
    );
    const tall = container.querySelector("#tall");
    const short = container.querySelector("#short");
    const nodes = document.getElementsByTagName("*").length;

    await print("beforeprint");
    assert.equal(tall?.classList.contains("break-inside-avoid"), false, "the tall block still can't break");
    assert.equal(short?.classList.contains("break-inside-avoid"), true, "the short block may break");
    assert.equal(document.getElementsByTagName("*").length, nodes, "the measuring node stayed");

    await print("afterprint");
    assert.equal(tall?.classList.contains("break-inside-avoid"), true, "the tall block was left released");

    await unmount();
    await print("beforeprint");
    assert.equal(tall?.classList.contains("break-inside-avoid"), true, "an unmounted sheet still handled printing");
  } finally {
    window.HTMLElement.prototype.getBoundingClientRect = getBoundingClientRect;
  }
});

test("in print, the sheet takes its margins and footer from its named page", async () => {
  const { container, unmount } = await render(createElement(BuilderResumeSheet, null, createElement("p")));
  const sheet = container.firstElementChild;
  for (const utility of ["print:p-0", "print:w-auto", "print:[page:resume-sheet]"]) {
    assert.ok(sheet?.classList.contains(utility), `the sheet has no ${utility}`);
  }
  await unmount();
});
