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

test("the card's visibility switch follows skills.visible", async () => {
  const { container, unmount } = await renderCard({ ...skillsEditorFixtures.design, visible: false });
  assert.equal(container.querySelector('[role="switch"]')?.getAttribute("aria-checked"), "false");
  await unmount();
});
