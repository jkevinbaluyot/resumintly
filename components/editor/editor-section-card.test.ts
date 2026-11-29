import { after, test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { act, createElement, type Context, type FunctionComponent } from "react";
import { sectionTitleRowFixtures, type SectionTitleRow, type SectionTitleRowEvents } from "../../lib/editor-fixture.ts";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";
import type { SectionCardProps, SectionTitleRowSortableValue } from "./editor-section-card.tsx";

const modules = await loadComponents(
  ["editor-section-card.tsx", "editor-drag-handle.tsx", "editor-switch.tsx", "editor-move-buttons.tsx"].map((file) => join(import.meta.dirname, file)),
);
// Without children in its props, as createElement takes them as its own argument.
const SectionCard = modules["editor-section-card"].SectionCard as FunctionComponent<Omit<SectionCardProps, "children">>;
const SectionTitleRowSortable = modules["editor-section-card"].SectionTitleRowSortable as Context<SectionTitleRowSortableValue | undefined>;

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

// Renders the Summary card as a row of a sortable list would: inside the title row's sortable context.
const renderSortableCard = (value: SectionTitleRowSortableValue) =>
  render(
    createElement(
      SectionTitleRowSortable.Provider,
      { value },
      createElement(SectionCard, { ...sectionTitleRowFixtures.withoutCount, icon: null, onToggleVisible: noop, onMoveSection: noop }, createElement("input")),
    ),
  );

test('a movable row in a sortable list has a "Drag <title>" button with the grip; without one it has no drag button', async () => {
  const handles: (HTMLButtonElement | null)[] = [];
  const sortable = await renderSortableCard({ handleProps: { "aria-roledescription": "sortable" }, setHandleNode: (node) => void handles.push(node) });
  const handle = control(sortable.container, "Drag Summary");
  assert.ok(handle.querySelector("svg.lucide-grip-vertical"), "the drag button doesn't show the grip");
  assert.equal(handle.getAttribute("aria-roledescription"), "sortable", "the drag button lacks the binding's handle props");
  assert.ok(handles[0] === handle, "the binding wasn't handed the drag button");
  await sortable.unmount();

  const plain = await renderCard(sectionTitleRowFixtures.withoutCount);
  const names = [...titleRow(plain.container).querySelectorAll("button")].map((button) => button.getAttribute("aria-label"));
  assert.ok(!names.includes("Drag Summary"), `the plain row has a drag button: ${names.join(", ")}`);
  await plain.unmount();
});

test("a movable row in a sortable list disables its up and down buttons as the list asks", async () => {
  const first = await renderSortableCard({ moveUpDisabled: true });
  assert.equal(control(first.container, "Move Summary up").disabled, true, "up isn't disabled on the first section");
  assert.equal(control(first.container, "Move Summary down").disabled, false, "down is disabled on the first section");
  await first.unmount();
  const last = await renderSortableCard({ moveDownDisabled: true });
  assert.equal(control(last.container, "Move Summary up").disabled, false, "up is disabled on the last section");
  assert.equal(control(last.container, "Move Summary down").disabled, true, "down isn't disabled on the last section");
  await last.unmount();
});

// The title row's elements in document order, as `tag.class "aria-label"` indented by depth; what icons and buttons hold is left out.
const rowShape = (row: Element, depth = 0): string[] =>
  [...row.children].flatMap((child) => {
    const tag = child.tagName.toLowerCase();
    const label = child.getAttribute("aria-label");
    const own = `${"  ".repeat(depth)}${tag}.${child.getAttribute("class")}${label ? ` "${label}"` : ""}`;
    return tag === "svg" || tag === "button" ? [own] : [own, ...rowShape(child, depth + 1)];
  });

const moveClass =
  "inline-flex size-6 items-center justify-center rounded-lg border border-subtle/40 text-muted hover:border-subtle hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-subtle/40 disabled:hover:text-muted";
const switchClass =
  "inline-flex h-4.5 w-8 shrink-0 items-center rounded-full bg-subtle/40 p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-checked:bg-accent";

test("a movable row outside a sortable list keeps the Summary card UI's title row: decorative grip, icon, heading, count, moves, eye, switch", async () => {
  const { container, unmount } = await renderCard(sectionTitleRowFixtures.withCount);
  const row = titleRow(container);
  assert.equal(row.getAttribute("class"), "mb-2 flex h-6 items-center gap-2");
  assert.deepEqual(rowShape(row), [
    "svg.lucide lucide-grip-vertical size-4 shrink-0 text-subtle",
    "svg.section-icon",
    "h2.font-display text-lg",
    "div.ml-auto flex items-center gap-2",
    "  p.text-xs leading-4 text-muted",
    "  div.flex items-center gap-0.5",
    `    button.${moveClass} "Move Experience up"`,
    `    button.${moveClass} "Move Experience down"`,
    "  svg.lucide lucide-eye size-4 text-accent",
    `  button.${switchClass} "Show Experience"`,
  ]);
  assert.equal(row.firstElementChild?.getAttribute("aria-hidden"), "true", "the grip isn't decorative");
  assert.equal(row.querySelectorAll("button:disabled").length, 0, "a title row button is disabled");
  await unmount();
});

test("in a sortable list, a movable row's grip becomes its drag button and the rest of the title row is unchanged", async () => {
  const props = {
    ...sectionTitleRowFixtures.withCount,
    icon: createElement("svg", { "aria-hidden": "true", class: "section-icon" }),
    onToggleVisible: noop,
    onMoveSection: noop,
  };
  const sortable = await render(
    createElement(
      SectionTitleRowSortable.Provider,
      { value: { handleProps: { "aria-roledescription": "sortable" }, setHandleNode: noop } },
      createElement(SectionCard, props, createElement("input", { "aria-label": "Content" })),
    ),
  );
  const plain = await renderCard(sectionTitleRowFixtures.withCount);
  const bound = titleRow(sortable.container);
  const unbound = titleRow(plain.container);
  const handle = bound.firstElementChild;
  assert.ok(handle && handle.matches('button[aria-label="Drag Experience"]'), "the bound row's grip isn't its drag button");
  assert.ok(handle.firstElementChild?.matches('svg.lucide-grip-vertical[aria-hidden="true"]'), "the drag button doesn't show the decorative grip");
  assert.ok(unbound.firstElementChild?.matches("svg.lucide-grip-vertical"), "the plain row doesn't start with the grip");
  assert.equal(bound.getAttribute("class"), unbound.getAttribute("class"), "the row's container classes differ");
  // The row without its first element, the grip; useId hands each root its own heading id.
  const withoutGrip = (row: Element) => {
    const copy = row.cloneNode(true) as Element;
    copy.firstElementChild?.remove();
    return copy.outerHTML.replace(/ id="[^"]*"/g, "");
  };
  assert.equal(withoutGrip(bound), withoutGrip(unbound), "the title rows differ past the grip");
  await sortable.unmount();
  await plain.unmount();
});
