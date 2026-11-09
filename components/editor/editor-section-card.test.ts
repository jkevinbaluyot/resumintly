import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { createElement, type FunctionComponent } from "react";
import { sectionTitleRowFixtures } from "../../lib/editor-fixture.ts";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";
import type { SectionCardProps } from "./editor-section-card.tsx";

const modules = await loadComponents([join(import.meta.dirname, "editor-section-card.tsx")]);
// Without children in its props, as createElement takes them as its own argument.
const SectionCard = modules["editor-section-card"].SectionCard as FunctionComponent<Omit<SectionCardProps, "children">>;

after(closeDom);

// Renders a card with the given title row, an icon and one input as its content.
const renderCard = (row: { title: string; count?: string }) =>
  render(
    createElement(
      SectionCard,
      { ...row, icons: createElement("svg", { "aria-hidden": "true" }) },
      createElement("input", { "aria-label": "Content" }),
    ),
  );

// The row holding the card's heading.
const titleRow = (container: HTMLElement) => {
  const row = container.querySelector("h2")?.parentElement;
  assert.ok(row, "the card has no title row");
  return row;
};

test("with a count, the title row shows it after the heading", async () => {
  const { container, unmount } = await renderCard(sectionTitleRowFixtures.withCount);
  assert.match(textOf(titleRow(container)), /^Experience4 entries/);
  await unmount();
});

test("without a count, the title row shows only the heading's text", async () => {
  const { container, unmount } = await renderCard(sectionTitleRowFixtures.withoutCount);
  assert.equal(textOf(titleRow(container)), "Summary");
  await unmount();
});
