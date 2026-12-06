import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { act, createElement, Fragment, useState, type FunctionComponent } from "react";
import { experienceEntryFixtures, type ExperienceEntryProps, type SortableListProps } from "../../lib/editor-fixture.ts";
import { closeDom, loadComponents, render, textOf, typeInto } from "../test-dom.ts";

const modules = await loadComponents(
  readdirSync(import.meta.dirname)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(import.meta.dirname, file)),
);
const ExperienceEntryForm = modules["editor-experience-form"].ExperienceEntryForm as FunctionComponent<ExperienceEntryProps>;

after(closeDom);

const noop = () => {};

// Renders the form with the design's entry and the given props (no-op handlers by default).
const renderForm = (props: Partial<ExperienceEntryProps> = {}) =>
  render(
    createElement(ExperienceEntryForm, {
      item: experienceEntryFixtures.threeBullets,
      onFieldChange: noop,
      onBulletChange: noop,
      onAddBullet: noop,
      onRemoveBullet: noop,
      onMoveBullet: noop,
      onCollapse: noop,
      onRemove: noop,
      onMove: noop,
      ...props,
    }),
  );

// The input the label with this exact text is tied to.
const fieldInput = (container: HTMLElement, name: string) => {
  const label = [...container.querySelectorAll("label")].find((candidate) => textOf(candidate) === name);
  assert.ok(label, `no "${name}" label`);
  const input = label.control;
  assert.ok(input instanceof window.HTMLInputElement, `the "${name}" label isn't tied to an input`);
  return input;
};

test("the title row shows the company in bold, in an accent-bordered card", async () => {
  const { container, unmount } = await renderForm();
  const card = container.firstElementChild;
  assert.ok(card, "the form rendered nothing");
  assert.ok(card.classList.contains("border-accent/60"), `the card has no accent border: ${card.className}`);
  const heading = card.querySelector("h3");
  assert.ok(heading, "the entry has no heading");
  assert.equal(textOf(heading), "Northwind Labs");
  assert.ok(heading.classList.contains("font-semibold"), "the company name isn't bold");
  const handle = heading.parentElement?.querySelector("svg.lucide-grip-vertical");
  assert.ok(handle, "the title row has no drag handle");
  assert.equal(handle.getAttribute("aria-hidden"), "true");
  await unmount();
});

test("the four fields show the design's labels and values, in order", async () => {
  const { container, unmount } = await renderForm();
  assert.deepEqual(
    [...container.querySelectorAll("label")].map((label) => textOf(label)),
    ["Company", "Job title", "Location", "Dates"],
  );
  assert.equal(fieldInput(container, "Company").value, "Northwind Labs");
  assert.equal(fieldInput(container, "Job title").value, "Senior Frontend Engineer");
  assert.equal(fieldInput(container, "Location").value, "Manila, Philippines");
  assert.equal(fieldInput(container, "Dates").value, "Mar 2022 – Present");
  await unmount();
});

test("typing in a field calls onFieldChange with its field and the typed value", async () => {
  const calls: unknown[][] = [];
  const { container, unmount } = await renderForm({ onFieldChange: (field, value) => calls.push([field, value]) });
  await typeInto(fieldInput(container, "Company"), "Acme");
  await typeInto(fieldInput(container, "Job title"), "Lead");
  await typeInto(fieldInput(container, "Location"), "Cebu");
  await typeInto(fieldInput(container, "Dates"), "2024");
  assert.deepEqual(calls, [
    ["company", "Acme"],
    ["title", "Lead"],
    ["location", "Cebu"],
    ["dates", "2024"],
  ]);
  await unmount();
});

test("a blank company names the entry by its job title, then as an untitled entry", async () => {
  const { threeBullets } = experienceEntryFixtures;
  const first = await renderForm({ item: { ...threeBullets, company: " " } });
  assert.equal(textOf(first.container.querySelector("h3")), "Senior Frontend Engineer");
  await first.unmount();
  const second = await renderForm({ item: { ...threeBullets, company: "", title: "" } });
  assert.equal(textOf(second.container.querySelector("h3")), "Untitled entry");
  await second.unmount();
});

test("the Dates hint reads \"e.g. Mon YYYY – Mon YYYY\" and describes the Dates input", async () => {
  const { container, unmount } = await renderForm();
  const dates = fieldInput(container, "Dates");
  const hintId = dates.getAttribute("aria-describedby");
  assert.ok(hintId, "the Dates input has no description");
  assert.equal(textOf(document.getElementById(hintId)), "e.g. Mon YYYY \u2013 Mon YYYY");
  for (const name of ["Company", "Job title", "Location"]) {
    assert.equal(fieldInput(container, name).getAttribute("aria-describedby"), null, `${name} has a hint`);
  }
  await unmount();
});

// The bullet rows' inputs, in order.
const bulletInputs = (container: HTMLElement) =>
  [...container.querySelectorAll('li input[aria-label^="Bullet "]')].filter((input) => input instanceof window.HTMLInputElement);

// Clicks the button whose accessible name (or text) is `label`.
const click = async (container: HTMLElement, label: string) => {
  const button = [...container.querySelectorAll("button")].find(
    (candidate) => (candidate.getAttribute("aria-label") ?? textOf(candidate)) === label,
  );
  assert.ok(button, `no "${label}" button`);
  await act(async () => button.click());
};

test("the Bullets group lists the three bullets in order, as typed, then \"Add bullet\"", async () => {
  const { container, unmount } = await renderForm();
  const group = container.querySelector('[role="group"]');
  assert.ok(group, "the form has no Bullets group");
  const headingId = group.getAttribute("aria-labelledby");
  assert.ok(headingId, "the Bullets group has no label");
  assert.equal(textOf(document.getElementById(headingId)), "Bullets");
  assert.deepEqual(
    bulletInputs(container).map((input) => [input.getAttribute("aria-label"), input.value]),
    [
      ["Bullet 1", "Led the migration of a 40-screen design system to React 19 and TypeScript"],
      ["Bullet 2", "Cut dashboard load time by **38%** through code-splitting and image optimisation"],
      ["Bullet 3", "Mentored four engineers and introduced weekly accessibility reviews"],
    ],
  );
  assert.equal(textOf([...group.querySelectorAll("button")].at(-1) ?? null), "Add bullet");
  await unmount();
});

test("each bullet row has a drag handle, up, down and remove, and tints itself while its input has focus", async () => {
  const { container, unmount } = await renderForm();
  const rows = [...container.querySelectorAll("li")];
  assert.equal(rows.length, 3);
  rows.forEach((row, index) => {
    const handle = row.querySelector("svg.lucide-grip-vertical");
    assert.ok(handle, `bullet ${index + 1} has no drag handle`);
    assert.equal(handle.getAttribute("aria-hidden"), "true");
    assert.equal(row.querySelectorAll("button").length, 3, `bullet ${index + 1} hasn't up, down and remove`);
    assert.ok(row.classList.contains("has-[input:focus]:bg-border/60"), `bullet ${index + 1} has no focus tint`);
    const input = row.querySelector("input");
    assert.ok(input, `bullet ${index + 1} has no input`);
    // The accent ring of every editor input, shown while it has focus; jsdom applies no styles.
    assert.ok(input.classList.contains("focus-visible:outline-accent"), `bullet ${index + 1} has no focus ring`);
    assert.ok(input.classList.contains("text-ellipsis"), `bullet ${index + 1} doesn't truncate`);
  });
  await unmount();
});

test("an empty bullet shows an empty input, and **bold** markers show as typed", async () => {
  const empty = await renderForm({ item: experienceEntryFixtures.emptyBullet });
  assert.deepEqual(bulletInputs(empty.container).map((input) => input.value), [""]);
  await empty.unmount();
  const bold = await renderForm({ item: experienceEntryFixtures.boldBullet });
  assert.deepEqual(
    bulletInputs(bold.container).map((input) => input.value),
    ["Cut dashboard load time by **38%** through code-splitting and image optimisation"],
  );
  assert.equal(bold.container.querySelector("li strong"), null, "the bold markers are rendered as bold");
  await bold.unmount();
});

test("typing in a bullet and its buttons call the bullet handlers with its id", async () => {
  const calls: unknown[][] = [];
  const { container, unmount } = await renderForm({
    onBulletChange: (bulletId, text) => calls.push(["change", bulletId, text]),
    onAddBullet: () => calls.push(["add"]),
    onRemoveBullet: (bulletId) => calls.push(["remove", bulletId]),
    onMoveBullet: (bulletId, direction) => calls.push(["move", bulletId, direction]),
  });
  const [first, second, third] = experienceEntryFixtures.threeBullets.bullets.map(({ id }) => id);
  await typeInto(bulletInputs(container)[1], "Cut it");
  await click(container, "Move bullet 1 down");
  await click(container, "Move bullet 3 up");
  await click(container, "Remove bullet 2");
  await click(container, "Add bullet");
  assert.deepEqual(calls, [
    ["change", second, "Cut it"],
    ["move", first, "down"],
    ["move", third, "up"],
    ["remove", second],
    ["add"],
  ]);
  await unmount();
});

// The form over its own copy of the design's entry, where removing a bullet takes it out.
function FormRemovingBullets() {
  const [item, setItem] = useState(experienceEntryFixtures.threeBullets);
  return createElement(ExperienceEntryForm, {
    item,
    onFieldChange: noop,
    onBulletChange: noop,
    onAddBullet: noop,
    onRemoveBullet: (bulletId) =>
      setItem((current) => ({ ...current, bullets: current.bullets.filter((bullet) => bullet.id !== bulletId) })),
    onMoveBullet: noop,
    onCollapse: noop,
    onRemove: noop,
    onMove: noop,
  });
}

test("removing a bullet keeps focus on the bullet that had it, not the one that moves into its place", async () => {
  const { container, unmount } = await render(createElement(FormRemovingBullets));
  const [, , third] = bulletInputs(container);
  const thirdText = experienceEntryFixtures.threeBullets.bullets[2].text;
  assert.equal(third.value, thirdText);
  third.focus();
  await click(container, "Remove bullet 2");
  assert.equal(bulletInputs(container).length, 2);
  assert.ok(document.activeElement instanceof window.HTMLInputElement, "focus left the bullet inputs");
  assert.equal(document.activeElement.value, thirdText);
  await unmount();
});

// Presses `key` in `target`, as a keydown that bubbles.
const pressKey = (target: HTMLElement, key: string, init: KeyboardEventInit = {}) =>
  act(async () => {
    target.dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
  });

test("Enter in a bullet calls onAddBullet with that bullet's id, but not while composing", async () => {
  const calls: unknown[][] = [];
  const { container, unmount } = await renderForm({ onAddBullet: (afterBulletId) => calls.push([afterBulletId]) });
  const second = experienceEntryFixtures.threeBullets.bullets[1].id;
  const input = bulletInputs(container)[1];
  await pressKey(input, "Enter", { isComposing: true });
  assert.deepEqual(calls, []);
  await pressKey(input, "a");
  assert.deepEqual(calls, []);
  await pressKey(input, "Enter");
  assert.deepEqual(calls, [[second]]);
  await unmount();
});

// The form over its own copy of the design's entry, where adding a bullet puts an empty one after
// the given bullet, or at the end.
let addedBulletIds = 0;
function FormAddingBullets() {
  const [item, setItem] = useState(experienceEntryFixtures.threeBullets);
  return createElement(ExperienceEntryForm, {
    item,
    onFieldChange: noop,
    onBulletChange: noop,
    onAddBullet: (afterBulletId) =>
      setItem((current) => {
        const bullets = [...current.bullets];
        const index = bullets.findIndex((bullet) => bullet.id === afterBulletId);
        bullets.splice(index === -1 ? bullets.length : index + 1, 0, { id: `added-${++addedBulletIds}`, text: "" });
        return { ...current, bullets };
      }),
    onRemoveBullet: noop,
    onMoveBullet: noop,
    onCollapse: noop,
    onRemove: noop,
    onMove: noop,
  });
}

test("Enter in a bullet focuses the empty bullet the parent inserts below it", async () => {
  const { container, unmount } = await render(createElement(FormAddingBullets));
  const second = bulletInputs(container)[1];
  second.focus();
  await pressKey(second, "Enter");
  const inputs = bulletInputs(container);
  assert.deepEqual(
    inputs.map((input) => input.value),
    [...experienceEntryFixtures.threeBullets.bullets.map(({ text }) => text)].toSpliced(2, 0, ""),
  );
  assert.ok(document.activeElement === inputs[2], "focus isn't on the bullet inserted below bullet 2");
  await unmount();
});

test('"Add bullet" focuses the empty bullet the parent appends', async () => {
  const { container, unmount } = await render(createElement(FormAddingBullets));
  await click(container, "Add bullet");
  const inputs = bulletInputs(container);
  assert.equal(inputs.length, 4);
  assert.equal(inputs[3].value, "");
  assert.ok(document.activeElement === inputs[3], "focus isn't on the appended bullet");
  await unmount();
});

test("the title row's up, down and collapse buttons and the bottom Remove button are named after the entry", async () => {
  const { container, unmount } = await renderForm();
  const row = container.querySelector("h3")?.parentElement;
  assert.ok(row, "the entry has no title row");
  const buttons = [...row.querySelectorAll("button")];
  assert.deepEqual(
    buttons.map((button) => button.getAttribute("aria-label")),
    ["Move Northwind Labs up", "Move Northwind Labs down", "Collapse Northwind Labs"],
  );
  const [, , collapse] = buttons;
  assert.equal(collapse.getAttribute("aria-expanded"), "true");
  assert.ok(collapse.querySelector("svg.lucide-chevron-up"), "Collapse has no up chevron");
  for (const button of buttons) assert.equal(button.type, "button");
  const remove = [...container.querySelectorAll("button")].at(-1);
  assert.ok(remove, "the form has no buttons");
  assert.equal(remove.getAttribute("aria-label"), "Remove Northwind Labs");
  assert.equal(textOf(remove), "Remove");
  assert.equal(remove.type, "button");
  assert.ok(remove.querySelector("svg.lucide-trash-2"), "Remove has no trash icon");
  const addBullet = [...container.querySelectorAll("button")].find((button) => textOf(button) === "Add bullet");
  assert.ok(addBullet, "no Add bullet button");
  assert.ok(addBullet.compareDocumentPosition(remove) & window.Node.DOCUMENT_POSITION_FOLLOWING, "Remove isn't after the fields");
  await unmount();
});

test("every button in the form has a name, the bullets' named by their position", async () => {
  const { container, unmount } = await renderForm();
  assert.deepEqual(
    [...container.querySelectorAll("li button")].map((button) => button.getAttribute("aria-label")),
    [1, 2, 3].flatMap((n) => [`Move bullet ${n} up`, `Move bullet ${n} down`, `Remove bullet ${n}`]),
  );
  for (const button of container.querySelectorAll("button")) {
    assert.ok(button.getAttribute("aria-label") || textOf(button), "a button has no name");
  }
  await unmount();
});

test("an entry with no company or title is named \"untitled entry\" by its buttons", async () => {
  const { container, unmount } = await renderForm({ item: { ...experienceEntryFixtures.threeBullets, company: "", title: "" } });
  await click(container, "Collapse untitled entry");
  await click(container, "Remove untitled entry");
  await unmount();
});

test("the title row's buttons call onMove, onCollapse and onRemove", async () => {
  const calls: unknown[][] = [];
  const { container, unmount } = await renderForm({
    onMove: (direction) => calls.push(["move", direction]),
    onCollapse: () => calls.push(["collapse"]),
    onRemove: () => calls.push(["remove"]),
  });
  await click(container, "Move Northwind Labs up");
  await click(container, "Move Northwind Labs down");
  await click(container, "Collapse Northwind Labs");
  await click(container, "Remove Northwind Labs");
  assert.deepEqual(calls, [["move", "up"], ["move", "down"], ["collapse"], ["remove"]]);
  await unmount();
});

test("a sortable list gets the bullet ids and its move handler, and hands each row its binding without changing the row", async () => {
  const plain = await renderForm();
  const plainRows = [...plain.container.querySelectorAll("li")].map((row) => row.outerHTML);
  const plainListClass = plain.container.querySelector("ul")?.className;
  await plain.unmount();

  const received: { ids: readonly string[]; onMove: unknown; listClassName: string }[] = [];
  const rowRefs: (Element | null)[] = [];
  const handleRefs: (Element | null)[] = [];
  const onMove = (from: number, to: number) => void [from, to];
  // Stands in for the dnd-kit list: it draws its own <ul> and renders every row in it with a binding of its own.
  const List: FunctionComponent<SortableListProps> = ({ ids, onMove: move, renderItem, listClassName }) => {
    received.push({ ids, onMove: move, listClassName });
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
  const { container, unmount } = await renderForm({ sortableBullets: { List, onMove } });
  const last = received.at(-1);
  assert.deepEqual(
    last?.ids,
    experienceEntryFixtures.threeBullets.bullets.map((bullet) => bullet.id),
  );
  assert.ok(last?.onMove === onMove, "the list didn't get the form's move handler");
  assert.equal(last?.listClassName, plainListClass, "the list doesn't draw its <ul> as the plain list does");
  assert.equal(container.querySelectorAll("ul").length, 1, "the form wraps the list's <ul> in a list of its own");
  const rows = [...container.querySelectorAll("ul > li")];
  assert.equal(rows.length, 3);
  rows.forEach((row, index) => {
    const bullet = `bullet ${index + 1}`;
    assert.ok(rowRefs[index] === row, `${bullet}'s ref is not its row`);
    assert.equal(row.getAttribute("style"), `transform: translate3d(0px, ${index}px, 0);`);
    const handle = row.firstElementChild;
    assert.ok(handle instanceof window.HTMLButtonElement, `${bullet}'s grip is not a button`);
    assert.ok(handleRefs[index] === handle, `${bullet}'s handle ref is not its drag button`);
    assert.equal(handle.getAttribute("aria-label"), `Drag ${bullet}`);
    assert.equal(handle.getAttribute("aria-roledescription"), "sortable");
    // Unwrapped and without its transform, the row is the plain list's row.
    const clone = row.cloneNode(true);
    assert.ok(clone instanceof window.HTMLLIElement);
    clone.removeAttribute("style");
    const button = clone.firstElementChild;
    assert.ok(button, `${bullet} is empty`);
    button.replaceWith(...button.childNodes);
    assert.equal(clone.outerHTML, plainRows[index], `${bullet}'s content changed`);
  });
  const moveButton = (label: string) => container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
  assert.ok(moveButton("Move bullet 1 up")?.disabled, "the first bullet can move up");
  assert.ok(!moveButton("Move bullet 1 down")?.disabled, "the first bullet can't move down");
  assert.ok(moveButton("Move bullet 3 down")?.disabled, "the last bullet can move down");
  assert.ok(!moveButton("Move bullet 3 up")?.disabled, "the last bullet can't move up");
  await unmount();
});

test("Enter and \"Add bullet\" focus the new bullet in a sortable list too", async () => {
  const { threeBullets } = experienceEntryFixtures;
  // Draws its rows without a drag library, as the plain list does.
  const List: FunctionComponent<SortableListProps> = ({ ids, renderItem, listClassName }) =>
    createElement("ul", { className: listClassName }, ids.map((id, index) => createElement(Fragment, { key: id }, renderItem(id, index, {}))));
  const Parent = () => {
    const [item, setItem] = useState(threeBullets);
    return createElement(ExperienceEntryForm, {
      item,
      sortableBullets: { List, onMove: noop },
      onFieldChange: noop,
      onBulletChange: noop,
      onAddBullet: () => setItem({ ...item, bullets: [...item.bullets, { id: "new", text: "" }] }),
      onRemoveBullet: noop,
      onMoveBullet: noop,
      onCollapse: noop,
      onRemove: noop,
      onMove: noop,
    });
  };
  const { container, unmount } = await render(createElement(Parent));
  await click(container, "Add bullet");
  const inputs = bulletInputs(container);
  assert.equal(inputs.length, 4);
  assert.ok(document.activeElement === inputs[3], "focus isn't on the new bullet");
  await unmount();
});
