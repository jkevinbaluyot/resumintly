import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import { closeDom, loadComponents, render } from "../test-dom.ts";
import type { SectionRailProps } from "./section-rail.tsx";
import type { SectionId } from "@/lib/builder-fixture";

const modules = await loadComponents([join(import.meta.dirname, "section-rail.tsx")]);
const SectionRail = modules["section-rail"].SectionRail as FunctionComponent<SectionRailProps>;

after(closeDom);

const renderRail = (activeSection: SectionId, onSelectSection: SectionRailProps["onSelectSection"] = () => {}) =>
  render(createElement(SectionRail, { activeSection, onSelectSection }));

const buttons = (container: HTMLElement) => [...container.querySelectorAll<HTMLButtonElement>("button")];

test("a named nav holds one named button per section", async () => {
  const { container, unmount } = await renderRail("header");
  const nav = container.querySelector("nav");
  assert.ok(nav, "no nav");
  assert.equal(nav.getAttribute("aria-label"), "Sections");
  assert.deepEqual(
    buttons(container).map((button) => button.textContent),
    ["Header", "Summary", "Education", "Experience", "Skills", "References", "Style"],
  );
  for (const button of buttons(container)) {
    assert.ok(nav.contains(button), `${button.textContent} is outside the nav`);
    assert.equal(button.type, "button", `${button.textContent} is not type="button"`);
    assert.notEqual(button.tabIndex, -1, `${button.textContent} is out of the tab order`);
  }
  await unmount();
});

test("only the active section is aria-current", async () => {
  const { container, unmount } = await renderRail("experience");
  assert.deepEqual(
    buttons(container)
      .filter((button) => button.hasAttribute("aria-current"))
      .map((button) => [button.textContent, button.getAttribute("aria-current")]),
    [["Experience", "true"]],
  );
  await unmount();
});

test("clicking a section selects it", async () => {
  const calls: SectionId[] = [];
  const { container, unmount } = await renderRail("header", (section) => calls.push(section));
  const skills = buttons(container).find((button) => button.textContent === "Skills");
  assert.ok(skills, "no Skills button");
  await act(async () => skills.click());
  assert.deepEqual(calls, ["skills"]);
  await unmount();
});

test("below the lg breakpoint the rail is hidden, and it never prints", async () => {
  const { container, unmount } = await renderRail("header");
  const nav = container.querySelector("nav");
  assert.ok(nav, "no nav");
  assert.ok(nav.classList.contains("max-lg:hidden"), "the rail shows below lg");
  assert.ok(nav.classList.contains("print:hidden"), "the rail prints");
  assert.ok(nav.classList.contains("flex"), "the rail is hidden at desktop widths");
  await unmount();
});
