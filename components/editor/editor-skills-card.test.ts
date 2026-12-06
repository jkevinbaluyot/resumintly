import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement, Fragment, useState, type FunctionComponent } from "react";
import { skillsEditorFixtures, type SkillsEditorProps, type SortableListProps } from "../../lib/editor-fixture.ts";
import { closeDom, loadComponents, render, textOf, typeInto } from "../test-dom.ts";

// Skills with ids from their position, as `skill-1`, `skill-2`.
const skillsOf = (...texts: string[]) => texts.map((text, index) => ({ id: `skill-${index + 1}`, text }));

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

// jsdom lays nothing out, so the size class is the only check. WCAG 2.5.8 asks for 24 by 24 px targets.
test("every remove, move and add button is at least 24 px square", async () => {
  const { container, unmount } = await renderCard();
  for (const category of categories(container)) {
    for (const button of category.querySelectorAll("button")) {
      const sized = [...button.classList].some((name) => name === "size-6" || name === "h-6.5");
      assert.ok(sized, `${button.getAttribute("aria-label")} is smaller than 24 px`);
    }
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

// The accessible name of every button or input in a category, in order.
const controlNames = (category: Element) =>
  [...category.querySelectorAll("button, input")].map((control) => control.getAttribute("aria-label"));

test("a category's controls are named by its label, and its chips' by their skill", async () => {
  const { container, unmount } = await renderCard();
  assert.deepEqual(controlNames(categories(container)[0]), [
    "Category 1 label",
    "Move Languages up",
    "Move Languages down",
    "Remove category Languages",
    "Languages skill 1",
    "Remove TypeScript from Languages",
    "Languages skill 2",
    "Remove JavaScript from Languages",
    "Languages skill 3",
    "Remove Python from Languages",
    "Languages skill 4",
    "Remove SQL from Languages",
    "Add skill to Languages",
  ]);
  const tools = controlNames(categories(container)[2]);
  assert.equal(tools[0], "Category 3 label");
  assert.ok(tools.includes("Remove category Tools"), "no \"Remove category Tools\"");
  assert.ok(tools.includes("Remove AWS from Tools"), "no \"Remove AWS from Tools\"");
  await unmount();
});

test("a blank label or skill is named \"untitled\" with its position", async () => {
  const { container, unmount } = await renderCard({
    visible: true,
    items: [{ id: "skills-blank", label: "  ", items: skillsOf(" ") }],
  });
  assert.deepEqual(controlNames(categories(container)[0]), [
    "Category 1 label",
    "Move untitled category 1 up",
    "Move untitled category 1 down",
    "Remove category untitled category 1",
    "untitled category 1 skill 1",
    "Remove untitled skill 1 from untitled category 1",
    "Add skill to untitled category 1",
  ]);
  await unmount();
});

test("no two controls share a name, with blank, repeated and repeated-blank labels and skills", async () => {
  const { container, unmount } = await renderCard({
    visible: true,
    items: [
      { id: "skills-a", label: "Tools", items: skillsOf("React", "react ", "", " ") },
      { id: "skills-b", label: "tools", items: skillsOf("React") },
      { id: "skills-c", label: "", items: skillsOf("") },
      { id: "skills-d", label: " ", items: skillsOf("") },
    ],
  });
  const names = categories(container).flatMap(controlNames);
  const repeated = names.filter((name, index) => names.indexOf(name) !== index);
  assert.deepEqual(repeated, [], "some controls share a name");
  assert.deepEqual(controlNames(categories(container)[0]).slice(1, 12), [
    "Move Tools (category 1) up",
    "Move Tools (category 1) down",
    "Remove category Tools (category 1)",
    "Tools (category 1) skill 1",
    "Remove React (skill 1) from Tools (category 1)",
    "Tools (category 1) skill 2",
    "Remove react (skill 2) from Tools (category 1)",
    "Tools (category 1) skill 3",
    "Remove untitled skill 3 from Tools (category 1)",
    "Tools (category 1) skill 4",
    "Remove untitled skill 4 from Tools (category 1)",
  ]);
  await unmount();
});

test("every control calls its handler with its category's id and the skill's id", async () => {
  const calls: unknown[][] = [];
  const { container, unmount } = await renderCard(skillsEditorFixtures.design, {
    onToggleVisible: (next) => calls.push(["visible", next]),
    onMoveSection: (direction) => calls.push(["section", direction]),
    onAddSkill: (id) => calls.push(["add skill", id]),
    onRemoveSkill: (id, skillId) => calls.push(["remove skill", id, skillId]),
    onAddCategory: () => calls.push(["add category"]),
    onRemoveCategory: (id) => calls.push(["remove category", id]),
    onMoveCategory: (id, direction) => calls.push(["move category", id, direction]),
  });
  for (const button of container.querySelectorAll("button")) await act(async () => button.click());
  assert.deepEqual(calls, [
    ["section", "up"],
    ["section", "down"],
    ["visible", false],
    // The first category can't move up, nor the last down: their buttons are disabled.
    ...skillsEditorFixtures.design.items.flatMap(({ id, items }, index, categories) => [
      ...(index === 0 ? [] : [["move category", id, "up"]]),
      ...(index === categories.length - 1 ? [] : [["move category", id, "down"]]),
      ["remove category", id],
      ...items.map((skill) => ["remove skill", id, skill.id]),
      ["add skill", id],
    ]),
    ["add category"],
  ]);
  await unmount();
});

test("up is disabled on the first category and down on the last; the rest stay enabled", async () => {
  // The design's three categories, so the middle one shows both buttons enabled.
  const { container, unmount } = await renderCard();
  const disabled = [...container.querySelectorAll("li button")]
    .filter((button) => button instanceof window.HTMLButtonElement && button.disabled)
    .map((button) => button.getAttribute("aria-label"));
  assert.deepEqual(disabled, ["Move Languages up", "Move Tools down"]);
  await unmount();
});

test("typing in a label or a chip calls onLabelChange or onSkillChange", async () => {
  const calls: unknown[][] = [];
  const { container, unmount } = await renderCard(skillsEditorFixtures.design, {
    onLabelChange: (id, label) => calls.push(["label", id, label]),
    onSkillChange: (id, skillId, text) => calls.push(["skill", id, skillId, text]),
  });
  const input = (name: string) => {
    const found = container.querySelector(`input[aria-label="${name}"]`);
    assert.ok(found instanceof window.HTMLInputElement, `no "${name}" input`);
    return found;
  };
  await typeInto(input("Category 2 label"), "Libraries");
  await typeInto(input("Tools skill 5"), "Azure");
  assert.deepEqual(calls, [
    ["label", "skills-frameworks", "Libraries"],
    ["skill", "skills-tools", "skills-tools-aws", "Azure"],
  ]);
  await unmount();
});

// The card over its own copy of the design's skills, where removing a skill takes it out.
function CardRemovingSkills({ sortableSkills }: Pick<SkillsEditorProps, "sortableSkills">) {
  const [skills, setSkills] = useState(skillsEditorFixtures.design);
  return createElement(SkillsEditorCard, {
    skills,
    sortableSkills,
    onToggleVisible: noop,
    onMoveSection: noop,
    onLabelChange: noop,
    onSkillChange: noop,
    onAddSkill: noop,
    onRemoveSkill: (id, skillId) =>
      setSkills((current) => ({
        ...current,
        items: current.items.map((category) =>
          category.id === id ? { ...category, items: category.items.filter((skill) => skill.id !== skillId) } : category,
        ),
      })),
    onAddCategory: noop,
    onRemoveCategory: noop,
    onMoveCategory: noop,
  });
}

test("removing a skill keeps focus on the skill that had it, not the one that moves into its place", async () => {
  const { container, unmount } = await render(createElement(CardRemovingSkills));
  const [, , python] = categories(container)[0].querySelectorAll(":scope ul input");
  assert.ok(python instanceof window.HTMLInputElement);
  assert.equal(python.value, "Python");
  python.focus();
  const removeJavaScript = container.querySelector('button[aria-label="Remove JavaScript from Languages"]');
  assert.ok(removeJavaScript instanceof window.HTMLButtonElement, "no button removes JavaScript");
  await act(async () => removeJavaScript.click());
  assert.deepEqual(inputValues(categories(container)[0]), ["Languages", "TypeScript", "Python", "SQL"]);
  assert.ok(document.activeElement instanceof window.HTMLInputElement, "focus left the chip inputs");
  assert.equal(document.activeElement.value, "Python");
  await unmount();
});

test("removing a skill whose remove button had focus moves focus to its category's \"+ Add\"", async () => {
  const { container, unmount } = await render(createElement(CardRemovingSkills));
  const remove = container.querySelector('button[aria-label="Remove JavaScript from Languages"]');
  assert.ok(remove instanceof window.HTMLButtonElement, "no button removes JavaScript");
  remove.focus();
  await act(async () => remove.click());
  assert.deepEqual(inputValues(categories(container)[0]), ["Languages", "TypeScript", "Python", "SQL"]);
  assert.equal(document.activeElement?.getAttribute("aria-label"), "Add skill to Languages");
  await unmount();
});

// The card over its own copy of the design's skills, where "Add category" appends an empty category
// and a category's remove button takes it out, as the store does.
function CardEditingCategories() {
  const [skills, setSkills] = useState(skillsEditorFixtures.design);
  return createElement(SkillsEditorCard, {
    skills,
    onToggleVisible: noop,
    onMoveSection: noop,
    onLabelChange: noop,
    onSkillChange: noop,
    onAddSkill: noop,
    onRemoveSkill: noop,
    onAddCategory: () =>
      setSkills((current) => ({ ...current, items: [...current.items, { id: "skills-added", label: "", items: [] }] })),
    onRemoveCategory: (id) => setSkills((current) => ({ ...current, items: current.items.filter((category) => category.id !== id) })),
    onMoveCategory: noop,
  });
}

const addCategoryButton = (container: HTMLElement) => {
  const button = [...container.querySelectorAll("button")].find((candidate) => textOf(candidate) === "Add category");
  assert.ok(button instanceof window.HTMLButtonElement, "the card has no \"Add category\" button");
  return button;
};

test("clicking \"Add category\" focuses the new category's label once it appears", async () => {
  const { container, unmount } = await render(createElement(CardEditingCategories));
  const add = addCategoryButton(container);
  add.focus();
  await act(async () => add.click());
  const label = container.querySelector('input[aria-label="Category 4 label"]');
  assert.ok(label instanceof window.HTMLInputElement, "no label input for the new category");
  assert.ok(document.activeElement === label, "focus isn't on the new category's label");
  await unmount();
});

test("removing a category whose remove button had focus moves focus to \"Add category\"", async () => {
  const { container, unmount } = await render(createElement(CardEditingCategories));
  const remove = container.querySelector('button[aria-label="Remove category Frameworks"]');
  assert.ok(remove instanceof window.HTMLButtonElement, "no button removes Frameworks");
  remove.focus();
  await act(async () => remove.click());
  assert.deepEqual(categories(container).map((category) => inputValues(category)[0]), ["Languages", "Tools"]);
  assert.ok(document.activeElement === addCategoryButton(container), "focus isn't on \"Add category\"");
  await unmount();
});

test("a category's remove button is red and bordered, with a bold ×", async () => {
  const { container, unmount } = await renderCard();
  const remove = container.querySelector('button[aria-label="Remove category Languages"]');
  assert.ok(remove instanceof window.HTMLButtonElement, "no button removes Languages");
  for (const name of ["border", "border-danger", "text-danger-strong"]) {
    assert.ok(remove.classList.contains(name), `the remove button lacks ${name}`);
  }
  assert.equal(remove.querySelector("svg")?.getAttribute("stroke-width"), "2.5");
  await unmount();
});

test("removing a category leaves focus on a control that is still there", async () => {
  const { container, unmount } = await render(createElement(CardEditingCategories));
  const label = container.querySelector('input[aria-label="Category 1 label"]');
  assert.ok(label instanceof window.HTMLInputElement, "no label input for Languages");
  label.focus();
  const remove = container.querySelector('button[aria-label="Remove category Frameworks"]');
  assert.ok(remove instanceof window.HTMLButtonElement, "no button removes Frameworks");
  await act(async () => remove.click());
  assert.ok(document.activeElement === label, "focus left the Languages label");
  await unmount();
});

// The card over its own copy of the design's skills, where "+ Add" appends an empty skill, as the store
// does, and a button outside the card appends "Go" to Languages, as an update from elsewhere would.
function CardAddingSkills({ sortableSkills }: Pick<SkillsEditorProps, "sortableSkills">) {
  const [skills, setSkills] = useState(skillsEditorFixtures.design);
  const append = (id: string, skill: { id: string; text: string }) =>
    setSkills((current) => ({
      ...current,
      items: current.items.map((category) => (category.id === id ? { ...category, items: [...category.items, skill] } : category)),
    }));
  return createElement(
    "div",
    null,
    createElement(SkillsEditorCard, {
      skills,
      sortableSkills,
      onToggleVisible: noop,
      onMoveSection: noop,
      onLabelChange: noop,
      onSkillChange: noop,
      onAddSkill: (id) => append(id, { id: `${id}-added`, text: "" }),
      onRemoveSkill: noop,
      onAddCategory: noop,
      onRemoveCategory: noop,
      onMoveCategory: noop,
    }),
    createElement("button", { type: "button", onClick: () => append("skills-languages", { id: "skills-languages-go", text: "Go" }) }, "Add Go elsewhere"),
  );
}

test("clicking \"+ Add\" focuses the new empty chip once it appears", async () => {
  const { container, unmount } = await render(createElement(CardAddingSkills));
  const tools = categories(container)[2];
  const add = tools.querySelector('button[aria-label="Add skill to Tools"]');
  assert.ok(add instanceof window.HTMLButtonElement, "Tools has no \"+ Add\" button");
  await act(async () => add.click());
  const inputs = tools.querySelectorAll(":scope ul input");
  const added = inputs[inputs.length - 1];
  assert.ok(added instanceof window.HTMLInputElement, "Tools has no chip inputs");
  assert.equal(added.value, "", "the last chip isn't the new empty one");
  assert.ok(document.activeElement === added, "focus isn't on the new chip");
  await unmount();
});

test("a skill added without \"+ Add\" doesn't take the focus", async () => {
  const { container, unmount } = await render(createElement(CardAddingSkills));
  const label = container.querySelector('input[aria-label="Category 1 label"]');
  assert.ok(label instanceof window.HTMLInputElement, "no label input for Languages");
  label.focus();
  const elsewhere = [...container.querySelectorAll("button")].find((button) => textOf(button) === "Add Go elsewhere");
  assert.ok(elsewhere, "no outside add button");
  await act(async () => elsewhere.click());
  assert.equal(inputValues(categories(container)[0]).at(-1), "Go", "Go wasn't added to Languages");
  assert.ok(document.activeElement === label, "focus left the Languages label");
  await unmount();
});

// Stands in for the dnd-kit list: it draws its own <ul> and renders every category in it with a binding
// of its own, recording what it was given and the nodes the bindings were handed.
const fakeSortableList = () => {
  const received: { ids: readonly string[]; onMove: unknown; listClassName: string }[] = [];
  const rowRefs: (Element | null)[] = [];
  const handleRefs: (Element | null)[] = [];
  const List: FunctionComponent<SortableListProps> = ({ ids, onMove, renderItem, listClassName }) => {
    received.push({ ids, onMove, listClassName });
    return createElement(
      "ul",
      { className: listClassName },
      ids.map((id, index) =>
        createElement(
          Fragment,
          { key: id },
          renderItem(id, index, {
            setNode: (node) => {
              rowRefs[index] = node;
            },
            style: { transform: `translate3d(0px, ${index}px, 0)` },
            setHandleNode: (node) => {
              handleRefs[index] = node;
            },
            handleProps: { "aria-roledescription": "sortable" },
          }),
        ),
      ),
    );
  };
  return { List, received, rowRefs, handleRefs };
};

test("a sortable list gets the category ids and its move handler, and each category's grip becomes its drag button", async () => {
  const plain = await renderCard();
  const plainRows = categories(plain.container).map((category) => category.outerHTML);
  const plainListClass = plain.container.querySelector("section ul")?.className;
  await plain.unmount();

  const { List, received, rowRefs, handleRefs } = fakeSortableList();
  const onMove = (from: number, to: number) => void [from, to];
  const { container, unmount } = await renderCard(skillsEditorFixtures.design, { sortable: { List, onMove } });
  const last = received.at(-1);
  assert.deepEqual(last?.ids, skillsEditorFixtures.design.items.map((category) => category.id));
  assert.ok(last?.onMove === onMove, "the list didn't get the card's move handler");
  assert.equal(last?.listClassName, plainListClass, "the list doesn't draw its <ul> as the plain list does");
  const rows = categories(container);
  assert.equal(rows.length, 3);
  rows.forEach((row, index) => {
    const name = skillsEditorFixtures.design.items[index]?.label;
    assert.ok(rowRefs[index] === row, `${name}'s ref is not its block`);
    assert.equal(row.getAttribute("style"), `transform: translate3d(0px, ${index}px, 0);`);
    const handle = row.querySelector(":scope > * > button");
    assert.ok(handle instanceof window.HTMLButtonElement, `${name}'s grip is not a button`);
    assert.ok(handleRefs[index] === handle, `${name}'s handle ref is not its drag button`);
    assert.equal(handle.getAttribute("aria-label"), `Drag ${name}`);
    assert.equal(handle.getAttribute("aria-roledescription"), "sortable");
    assert.equal(row.getAttribute("aria-roledescription"), null, "the block itself drags, not only its grip");
    // Without its transform, and the grip taken out of its spacer and button, the block is the plain list's block.
    const clone = row.cloneNode(true);
    assert.ok(clone instanceof window.HTMLLIElement);
    clone.removeAttribute("style");
    const spacer = clone.firstElementChild;
    const grip = spacer?.querySelector("svg");
    assert.ok(spacer && grip, `${name} has no grip`);
    grip.setAttribute("class", `${grip.getAttribute("class")}`.replace("lucide-grip-vertical ", "lucide-grip-vertical mt-2.5 "));
    spacer.replaceWith(grip);
    assert.equal(clone.outerHTML, plainRows[index], `${name}'s content changed`);
  });
  await unmount();
});

test("in a sortable list, clicking \"Add category\" still focuses the new category's label", async () => {
  const { List } = fakeSortableList();
  function SortableCard() {
    const [skills, setSkills] = useState(skillsEditorFixtures.design);
    return createElement(SkillsEditorCard, {
      skills,
      sortable: { List, onMove: noop },
      onToggleVisible: noop,
      onMoveSection: noop,
      onLabelChange: noop,
      onSkillChange: noop,
      onAddSkill: noop,
      onRemoveSkill: noop,
      onAddCategory: () =>
        setSkills((current) => ({ ...current, items: [...current.items, { id: "skills-added", label: "", items: [] }] })),
      onRemoveCategory: noop,
      onMoveCategory: noop,
    });
  }
  const { container, unmount } = await render(createElement(SortableCard));
  await act(async () => addCategoryButton(container).click());
  const label = container.querySelector('input[aria-label="Category 4 label"]');
  assert.ok(label instanceof window.HTMLInputElement, "no label input for the new category");
  assert.ok(document.activeElement === label, "focus isn't on the new category's label");
  await unmount();
});

// Stands in for the dnd-kit list of a category's chips: as `fakeSortableList`, and it draws its children after the rows.
const fakeChipList = () => {
  const received = new Map<string, { onMove: (from: number, to: number) => void; listClassName: string }>();
  const rowRefs = new Map<string, Element | null>();
  const handleRefs = new Map<string, Element | null>();
  const List: FunctionComponent<SortableListProps> = ({ ids, onMove, renderItem, listClassName, children }) => {
    received.set(ids.join(), { onMove, listClassName });
    return createElement(
      "ul",
      { className: listClassName },
      ids.map((id, index) =>
        createElement(
          Fragment,
          { key: id },
          renderItem(id, index, {
            setNode: (node) => void rowRefs.set(id, node),
            style: { transform: `translate3d(${index}px, 0px, 0)` },
            setHandleNode: (node) => void handleRefs.set(id, node),
            handleProps: { "aria-roledescription": "sortable" },
          }),
        ),
      ),
      children,
    );
  };
  return { List, received, rowRefs, handleRefs };
};

test("sortable skills render each category's chips through the list, with \"+ Add\" after them in the same <ul>", async () => {
  const plain = await renderCard();
  const plainCategories = categories(plain.container).map((category) => ({
    listClass: category.querySelector("ul")?.className,
    chips: chips(category).map((chip) => chip.outerHTML),
  }));
  await plain.unmount();

  const { List, received, rowRefs, handleRefs } = fakeChipList();
  const moves: [string, number, number][] = [];
  const { container, unmount } = await renderCard(skillsEditorFixtures.design, {
    sortableSkills: { List, onMove: (categoryId, from, to) => moves.push([categoryId, from, to]) },
  });
  const rendered = categories(container);
  assert.equal(rendered.length, 3);
  skillsEditorFixtures.design.items.forEach((category, categoryIndex) => {
    const given = received.get(category.items.map((skill) => skill.id).join());
    assert.ok(given, `${category.label}'s chips didn't go through the list`);
    assert.equal(given.listClassName, plainCategories[categoryIndex].listClass, `${category.label}'s chip <ul> changed class`);
    given.onMove(0, 2);
    assert.deepEqual(moves.at(-1), [category.id, 0, 2], `${category.label}'s move doesn't name its category`);

    const items = chips(rendered[categoryIndex]);
    assert.equal(items.length, category.items.length + 1, `${category.label} doesn't end with "+ Add" in its <ul>`);
    assert.equal(items.at(-1)?.outerHTML, plainCategories[categoryIndex].chips.at(-1), `${category.label}'s "+ Add" changed`);
    category.items.forEach((skill, index) => {
      const chip = items[index];
      assert.ok(rowRefs.get(skill.id) === chip, `${skill.text}'s ref is not its chip`);
      assert.equal(chip.getAttribute("style"), `transform: translate3d(${index}px, 0px, 0);`);
      const handle = chip.firstElementChild;
      assert.ok(handle instanceof window.HTMLButtonElement, `${skill.text}'s grip is not a button`);
      assert.ok(handleRefs.get(skill.id) === handle, `${skill.text}'s handle ref is not its drag button`);
      assert.equal(handle.getAttribute("aria-label"), `Drag ${skill.text} in ${category.label}`);
      assert.equal(handle.getAttribute("aria-roledescription"), "sortable");
      assert.ok(handle.classList.contains("touch-none"), `a touch on ${skill.text}'s grip would scroll the page`);
      assert.ok(handle.classList.contains("after:size-6"), `${skill.text}'s grip has no 24px touch target`);
      // Without its transform, and the grip taken out of its button, the chip is the plain list's chip.
      const clone = chip.cloneNode(true);
      assert.ok(clone instanceof window.HTMLLIElement);
      clone.removeAttribute("style");
      const button = clone.firstElementChild;
      const grip = button?.querySelector("svg");
      assert.ok(button && grip, `${skill.text} has no grip`);
      button.replaceWith(grip);
      assert.equal(clone.outerHTML, plainCategories[categoryIndex].chips[index], `${skill.text}'s chip changed`);
    });
  });
  await unmount();
});

test("repeated skills get distinct drag button names", async () => {
  const { List } = fakeChipList();
  const skills = { ...skillsEditorFixtures.design, items: [{ id: "c", label: "Tools", items: skillsOf("Git", "Git") }] };
  const { container, unmount } = await renderCard(skills, { sortableSkills: { List, onMove: noop } });
  const names = [...container.querySelectorAll('button[aria-label^="Drag "]')].map((button) => button.getAttribute("aria-label"));
  const removeNames = [...container.querySelectorAll('button[aria-label^="Remove "][aria-label$=" from Tools"]')].map((button) =>
    button.getAttribute("aria-label")?.replace(/^Remove (.*) from Tools$/, "Drag $1 in Tools"),
  );
  assert.equal(new Set(names).size, 2, "two drag buttons share a name");
  assert.deepEqual(names, removeNames, "the drag buttons don't name the skills as the remove buttons do");
  await unmount();
});

test("with sortable skills, \"+ Add\" focuses the new chip, and removing a chip by its × focuses \"+ Add\"", async () => {
  const adding = await render(createElement(CardAddingSkills, { sortableSkills: { List: fakeChipList().List, onMove: noop } }));
  const tools = categories(adding.container)[2];
  const add = tools.querySelector('button[aria-label="Add skill to Tools"]');
  assert.ok(add instanceof window.HTMLButtonElement, "Tools has no \"+ Add\" button");
  await act(async () => add.click());
  const inputs = tools.querySelectorAll(":scope ul input");
  const added = inputs[inputs.length - 1];
  assert.ok(added instanceof window.HTMLInputElement, "Tools has no chip inputs");
  assert.equal(added.value, "", "the last chip isn't the new empty one");
  assert.ok(document.activeElement === added, "focus isn't on the new chip");
  await adding.unmount();

  const removing = await render(createElement(CardRemovingSkills, { sortableSkills: { List: fakeChipList().List, onMove: noop } }));
  const remove = removing.container.querySelector('button[aria-label="Remove JavaScript from Languages"]');
  assert.ok(remove instanceof window.HTMLButtonElement, "no button removes JavaScript");
  remove.focus();
  await act(async () => remove.click());
  assert.deepEqual(inputValues(categories(removing.container)[0]), ["Languages", "TypeScript", "Python", "SQL"]);
  assert.equal(document.activeElement?.getAttribute("aria-label"), "Add skill to Languages");
  await removing.unmount();
});

for (const [side, edge] of [
  ["before", "-left-1.25"],
  ["after", "-right-1.25"],
] as const) {
  test(`a skill chip told the drop lands ${side} it draws a decorative upright accent line on that side`, async () => {
    // Tells the first chip of each category where the drop lands, as the list does for the chip a drag is over.
    const List: FunctionComponent<SortableListProps> = ({ ids, renderItem, listClassName }) =>
      createElement(
        "ul",
        { className: listClassName },
        ids.map((id, index) => createElement(Fragment, { key: id }, renderItem(id, index, index === 0 ? { dropIndicator: side } : {}))),
      );
    const { container, unmount } = await renderCard(skillsEditorFixtures.design, { sortableSkills: { List, onMove: noop } });
    const [first, second] = chips(categories(container)[0]);
    // jsdom applies no styles, so the line is checked by its classes.
    assert.ok(first.classList.contains("relative"), `the chip doesn't place the line: ${first.className}`);
    const line = first.querySelector(":scope > span.bg-accent");
    assert.ok(line, "the chip draws no accent line");
    assert.equal(line.getAttribute("aria-hidden"), "true");
    for (const name of ["absolute", "inset-y-0", "w-1", "pointer-events-none", edge]) {
      assert.ok(line.classList.contains(name), `the line has no ${name} class: ${line.className}`);
    }
    assert.equal(second.querySelector(":scope > span.bg-accent"), null, "a chip the drag isn't over draws a line");
    await unmount();
  });
}

test("with sortable skills, a category with no skills still ends with \"+ Add\" in its <ul>", async () => {
  const { List, received } = fakeChipList();
  const skills = { ...skillsEditorFixtures.design, items: [{ id: "c", label: "Tools", items: [] }] };
  const { container, unmount } = await renderCard(skills, { sortableSkills: { List, onMove: noop } });
  assert.ok(received.has(""), "the empty category's chips didn't go through the list");
  const items = chips(categories(container)[0]);
  assert.equal(items.length, 1);
  assert.ok(items[0].querySelector('button[aria-label="Add skill to Tools"]'), "the only item isn't \"+ Add\"");
  await unmount();
});

test("the Skills card and its pieces import no store or storage", () => {
  // Only the presentational pieces: React, the icons, the other editor components, types and the naming helper.
  const allowed = /^(react|lucide-react|@\/components\/editor\/editor-[\w-]+|@\/lib\/(editor-fixture|unique-names))$/;
  for (const file of ["editor-skills-card.tsx", "editor-skill-category.tsx", "editor-skill-chip.tsx"]) {
    const source = readFileSync(join(import.meta.dirname, file), "utf8");
    for (const [, specifier] of source.matchAll(/from "([^"]+)"/g)) {
      assert.match(specifier, allowed, `${file} imports ${specifier}`);
    }
  }
});

// jsdom lays nothing out, so the classes and the size attribute are the only check of wrapping and sizing.
test("the chips wrap onto new lines when they don't fit", async () => {
  const { container, unmount } = await renderCard(skillsEditorFixtures.manyChips);
  const [tools] = categories(container);
  const list = tools.querySelector("ul");
  assert.ok(list, "the category has no chip list");
  for (const name of ["flex", "flex-wrap"]) assert.ok(list.classList.contains(name), `the chip list has no ${name}`);
  assert.ok([...list.classList].some((name) => name.startsWith("gap-")), "the chips have no gap between them");
  assert.equal(chips(tools).length, 17);
  await unmount();
});

test("each chip input sizes to its text, and an empty one keeps a character's width", async () => {
  const { container, unmount } = await renderCard({
    visible: true,
    items: [{ id: "skills-sizes", label: "Mixed", items: skillsOf("Git", "Tailwind CSS", "") }],
  });
  const inputs = [...categories(container)[0].querySelectorAll(":scope ul input")].filter(
    (input) => input instanceof window.HTMLInputElement,
  );
  for (const input of inputs) {
    assert.ok(input.classList.contains("field-sizing-content"), "the chip input doesn't size to its content");
    assert.ok(!input.classList.contains("w-full"), "the chip input fills its row");
  }
  assert.deepEqual(
    inputs.map((input) => input.size),
    [3, 12, 1],
  );
  await unmount();
});

test("the card's visibility switch follows skills.visible", async () => {
  const { container, unmount } = await renderCard({ ...skillsEditorFixtures.design, visible: false });
  assert.equal(container.querySelector('[role="switch"]')?.getAttribute("aria-checked"), "false");
  await unmount();
});
