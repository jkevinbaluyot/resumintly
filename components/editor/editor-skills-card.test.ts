import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement, type FunctionComponent } from "react";
import { skillsEditorFixtures, type SkillsEditorProps } from "../../lib/editor-fixture.ts";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

const modules = await loadComponents(
  readdirSync(import.meta.dirname)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(import.meta.dirname, file)),
);
const SkillsEditorCard = modules["editor-skills-card"].SkillsEditorCard as FunctionComponent<SkillsEditorProps>;

after(closeDom);

const noop = () => {};

// Renders the card with the given skills (the design's by default) and no-op handlers unless given.
const renderCard = (skills = skillsEditorFixtures.design, props: Partial<SkillsEditorProps> = {}) =>
  render(
    createElement(SkillsEditorCard, {
      skills,
      onToggleVisible: noop,
      onMoveSection: noop,
      onLabelChange: noop,
      onSkillChange: noop,
      onAddSkill: noop,
      onRemoveSkill: noop,
      onAddCategory: noop,
      onRemoveCategory: noop,
      onMoveCategory: noop,
      ...props,
    }),
  );

const titleRow = (container: HTMLElement) => {
  const row = container.querySelector("h2")?.parentElement;
  assert.ok(row, "the card has no title row");
  return row;
};

// The category blocks, in order: the items of the card's first list.
const categories = (container: HTMLElement) => {
  const list = container.querySelector("section ul");
  assert.ok(list, "the card has no category list");
  return [...list.children].filter((child) => child instanceof window.HTMLLIElement);
};

const inputValues = (element: Element) =>
  [...element.querySelectorAll("input")].map((input) => input.value);

test("the card is a section named by its Skills heading, with the star icon and \"3 categories\"", async () => {
  const { container, unmount } = await renderCard();
  const section = container.querySelector("section");
  assert.ok(section, "the card is not a section");
  assert.equal(textOf(document.getElementById(section.getAttribute("aria-labelledby") ?? "")), "Skills");
  const row = titleRow(container);
  assert.equal(textOf(row), "Skills3 categories");
  assert.ok(row.querySelector("svg.lucide-star"), "the title row has no star icon");
  assert.deepEqual(
    [...row.querySelectorAll("button")].map((button) => button.getAttribute("aria-label")),
    ["Move Skills up", "Move Skills down", "Show Skills"],
  );
  await unmount();
});

test("the design's three categories show their label, then their skills, in order", async () => {
  const { container, unmount } = await renderCard();
  assert.deepEqual(categories(container).map(inputValues), [
    ["Languages", "TypeScript", "JavaScript", "Python", "SQL"],
    ["Frameworks", "React", "Next.js", "Node.js", "Tailwind CSS"],
    ["Tools", "Git", "Docker", "Figma", "Netlify", "AWS"],
  ]);
  await unmount();
});

test("a category with no skills shows only its label, and the count follows the categories", async () => {
  const { container, unmount } = await renderCard(skillsEditorFixtures.emptyCategory);
  assert.match(textOf(titleRow(container)), /4 categories$/);
  assert.deepEqual(inputValues(categories(container)[3]), ["Soft skills"]);
  await unmount();
});

// The chips of a category: the items of its own list.
const chips = (category: Element) => {
  const list = category.querySelector("ul");
  assert.ok(list, "the category has no chip list");
  return [...list.children];
};

test("each category has a decorative drag handle, its label input, up, down and remove", async () => {
  const { container, unmount } = await renderCard();
  for (const category of categories(container)) {
    const handle = category.querySelector(":scope > svg.lucide-grip-vertical");
    assert.ok(handle, "the category has no drag handle");
    assert.equal(handle.getAttribute("aria-hidden"), "true");
    const label = category.querySelector("input");
    assert.ok(label, "the category has no label input");
    const controls = label.parentElement?.querySelectorAll(":scope > div > button");
    assert.equal(controls?.length, 3, "the label row hasn't up, down and remove");
  }
  const [languages] = categories(container);
  const row = languages.querySelector("input")?.parentElement;
  assert.ok(row);
  assert.ok(row.querySelector("svg.lucide-chevron-up"), "no up button");
  assert.ok(row.querySelector("svg.lucide-chevron-down"), "no down button");
  assert.ok(row.querySelector("svg.lucide-x"), "no remove button");
  await unmount();
});

test("each chip has a decorative drag handle, its input and a remove button; each category ends with \"+ Add\"", async () => {
  const { container, unmount } = await renderCard();
  for (const category of categories(container)) {
    const items = chips(category);
    const add = items.at(-1);
    assert.ok(add, "the category has no chips");
    for (const chip of items.slice(0, -1)) {
      const handle = chip.querySelector("svg.lucide-grip-vertical");
      assert.ok(handle, "the chip has no drag handle");
      assert.equal(handle.getAttribute("aria-hidden"), "true");
      assert.equal(chip.querySelectorAll("input").length, 1, "the chip has no input");
      const buttons = chip.querySelectorAll("button");
      assert.equal(buttons.length, 1, "the chip has no remove button");
      assert.ok(buttons[0].querySelector("svg.lucide-x"), "the chip's button isn't an ×");
    }
    const addButton = add.querySelector("button");
    assert.ok(addButton, "the category doesn't end with a button");
    assert.equal(textOf(addButton), "Add");
    assert.ok(addButton.querySelector("svg.lucide-plus"), "the add chip has no +");
    assert.ok(addButton.classList.contains("border-dashed"), "the add chip isn't dashed");
  }
  await unmount();
});

test("a category with no skills still ends with \"+ Add\"; the card ends with \"Add category\"", async () => {
  const { container, unmount } = await renderCard(skillsEditorFixtures.emptyCategory);
  const empty = categories(container)[3];
  assert.deepEqual(chips(empty).map((chip) => textOf(chip)), ["Add"]);
  assert.equal(textOf([...container.querySelectorAll("button")].at(-1) ?? null), "Add category");
  await unmount();
});

test("the card's visibility switch follows skills.visible", async () => {
  const { container, unmount } = await renderCard({ ...skillsEditorFixtures.design, visible: false });
  assert.equal(container.querySelector('[role="switch"]')?.getAttribute("aria-checked"), "false");
  await unmount();
});
