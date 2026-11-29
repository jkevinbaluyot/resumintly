import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, type FunctionComponent } from "react";
import { sectionTitleRowFixtures, type SectionTitleRow, type SectionTitleRowEvents } from "../../lib/editor-fixture.ts";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";
import type { SectionCardProps } from "./editor-section-card.tsx";

const modules = await loadComponents(
  ["editor-section-card.tsx", "editor-switch.tsx", "editor-move-buttons.tsx"].map((file) => join(import.meta.dirname, file)),
);
// Without children in its props, as createElement takes them as its own argument.
const SectionCard = modules["editor-section-card"].SectionCard as FunctionComponent<Omit<SectionCardProps, "children">>;

after(closeDom);

const noop = () => {};

// Renders a card with the given title row and handlers (no-ops by default), an icon and one input as its content.
// A row fixed at the bottom gets no onMoveSection, as it has no up and down buttons.
const renderCard = (row: SectionTitleRow, events: Partial<SectionTitleRowEvents> = {}) =>
  render(
    createElement(
      SectionCard,
      {
        ...row,
        icon: createElement("svg", { "aria-hidden": "true", class: "section-icon" }),
        onToggleVisible: noop,
        ...(row.fixed ? {} : { onMoveSection: noop }),
        ...events,
      } as Omit<SectionCardProps, "children">,
      createElement("input", { "aria-label": "Content" }),
    ),
  );

// The row holding the card's heading.
const titleRow = (container: HTMLElement) => {
  const row = container.querySelector("h2")?.parentElement;
  assert.ok(row, "the card has no title row");
  return row;
};

// The title row's control named `name`.
const control = (container: HTMLElement, name: string) => {
  const button = [...titleRow(container).querySelectorAll("button")].find((candidate) => candidate.getAttribute("aria-label") === name);
  assert.ok(button, `no "${name}" control in the title row`);
  return button;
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

test("a movable row has a decorative drag handle before the section icon, and an eye before its switch", async () => {
  const { container, unmount } = await renderCard(sectionTitleRowFixtures.withCount);
  const row = titleRow(container);
  const icons = [...row.querySelectorAll("svg")];
  assert.ok(icons[0].classList.contains("lucide-grip-vertical"), "the first icon is not the drag handle");
  assert.ok(icons[1].classList.contains("section-icon"), "the section icon doesn't follow the drag handle");
  for (const icon of icons) assert.equal(icon.getAttribute("aria-hidden"), "true");
  const eye = row.querySelector("svg.lucide-eye");
  assert.ok(eye, "the row has no eye icon");
  assert.ok(eye.compareDocumentPosition(control(container, "Show Experience")) & window.Node.DOCUMENT_POSITION_FOLLOWING, "the eye is not before the switch");
  await unmount();
});

test("the controls follow the count: up, down, then the switch", async () => {
  const { container, unmount } = await renderCard(sectionTitleRowFixtures.withCount);
  assert.deepEqual(
    [...titleRow(container).querySelectorAll("button")].map((button) => button.getAttribute("aria-label")),
    ["Move Experience up", "Move Experience down", "Show Experience"],
  );
  await unmount();
});

test("the switch is a button with the switch role, named after the section, on while it shows", async () => {
  const shown = await renderCard(sectionTitleRowFixtures.withoutCount);
  const on = control(shown.container, "Show Summary");
  assert.equal(on.getAttribute("role"), "switch");
  assert.equal(on.getAttribute("type"), "button");
  assert.equal(on.getAttribute("aria-checked"), "true");
  await shown.unmount();

  const hidden = await renderCard({ ...sectionTitleRowFixtures.withoutCount, visible: false });
  assert.equal(control(hidden.container, "Show Summary").getAttribute("aria-checked"), "false");
  await hidden.unmount();
});

test("a hidden section's content is dimmed, its title row and fields are not; a shown section and the header are not dimmed", async () => {
  // The card's content: the section's last child, after the title row.
  const body = (container: HTMLElement) => {
    const content = container.querySelector("section > div:last-child");
    assert.ok(content, "the card has no content");
    return content;
  };
  const hidden = await renderCard({ ...sectionTitleRowFixtures.withoutCount, visible: false });
  assert.ok(body(hidden.container).classList.contains("opacity-60"), "the hidden section's content isn't dimmed");
  assert.ok(!titleRow(hidden.container).classList.contains("opacity-60"), "the hidden section's title row is dimmed");
  const input = hidden.container.querySelector("input");
  assert.ok(input && !input.disabled && !input.closest("[inert], [aria-disabled]"), "the hidden section's field isn't editable");
  await hidden.unmount();

  const shown = await renderCard(sectionTitleRowFixtures.withoutCount);
  assert.ok(!body(shown.container).classList.contains("opacity-60"), "the shown section's content is dimmed");
  await shown.unmount();

  const header = await render(createElement(SectionCard, { title: "Header", icon: null, fixed: "top" }, createElement("input")));
  assert.ok(!body(header.container).classList.contains("opacity-60"), "the header's content is dimmed");
  await header.unmount();
});

test("the switch calls onToggleVisible with the opposite of the section's visibility", async () => {
  const calls: boolean[] = [];
  const shown = await renderCard(sectionTitleRowFixtures.withoutCount, { onToggleVisible: (next) => calls.push(next) });
  await act(async () => control(shown.container, "Show Summary").click());
  await shown.unmount();
  const hidden = await renderCard({ ...sectionTitleRowFixtures.withoutCount, visible: false }, { onToggleVisible: (next) => calls.push(next) });
  await act(async () => control(hidden.container, "Show Summary").click());
  await hidden.unmount();
  assert.deepEqual(calls, [false, true]);
});

test("the up and down buttons call onMoveSection with their direction", async () => {
  const calls: string[] = [];
  const { container, unmount } = await renderCard(sectionTitleRowFixtures.withoutCount, {
    onMoveSection: (direction) => calls.push(direction),
  });
  await act(async () => control(container, "Move Summary up").click());
  await act(async () => control(container, "Move Summary down").click());
  assert.deepEqual(calls, ["up", "down"]);
  await unmount();
});

test("a row fixed at the bottom shows the lock, the section icon, the heading, the badge and the count, in order", async () => {
  const { container, unmount } = await renderCard(sectionTitleRowFixtures.fixedBottom);
  const row = titleRow(container);
  assert.equal(textOf(row), "ReferencesFixed at bottom2 entries");
  const icons = [...row.querySelectorAll("svg")];
  assert.ok(icons[0].classList.contains("lucide-lock"), "the first icon is not the lock");
  assert.ok(icons[1].classList.contains("section-icon"), "the section icon doesn't follow the lock");
  assert.ok(icons[1].compareDocumentPosition(row.querySelector("h2") as Node) & window.Node.DOCUMENT_POSITION_FOLLOWING, "the icons are not before the heading");
  for (const icon of icons) assert.equal(icon.getAttribute("aria-hidden"), "true");
  await unmount();
});

test("a row fixed at the bottom has the eye and the switch, but no drag handle or up and down buttons", async () => {
  const calls: boolean[] = [];
  const { container, unmount } = await renderCard(sectionTitleRowFixtures.fixedBottom, { onToggleVisible: (next) => calls.push(next) });
  const row = titleRow(container);
  assert.equal(row.querySelector("svg.lucide-grip-vertical"), null, "the row has a drag handle");
  assert.ok(row.querySelector("svg.lucide-eye"), "the row has no eye icon");
  assert.deepEqual(
    [...row.querySelectorAll("button")].map((button) => button.getAttribute("aria-label")),
    ["Show References"],
  );
  const toggle = control(container, "Show References");
  assert.equal(toggle.getAttribute("aria-checked"), "true");
  await act(async () => toggle.click());
  assert.deepEqual(calls, [false]);
  await unmount();
});

test("a row fixed at the top has no drag handle, no up and down buttons and no switch", async () => {
  const { container, unmount } = await render(createElement(SectionCard, { title: "Header", icon: null, fixed: "top" }, createElement("input")));
  const row = titleRow(container);
  assert.equal(row.querySelector("svg.lucide-grip-vertical"), null, "the row has a drag handle");
  assert.equal(row.querySelectorAll("button").length, 0, "the row has buttons");
  await unmount();
});

test("a movable row has no lock or badge", async () => {
  const { container, unmount } = await renderCard(sectionTitleRowFixtures.withCount);
  const row = titleRow(container);
  assert.equal(row.querySelector("svg.lucide-lock"), null, "the row has a lock");
  assert.doesNotMatch(textOf(row), /Fixed/);
  await unmount();
});
