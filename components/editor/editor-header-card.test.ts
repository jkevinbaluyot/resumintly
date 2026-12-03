import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement, Fragment, type FunctionComponent } from "react";
import {
  headerEditorFixture,
  headerEditorLongUrlFixture,
  headerEditorNoLinksFixture,
  type HeaderEditorEvents,
  type HeaderEditorProps,
  type SortableListProps,
} from "../../lib/editor-fixture.ts";
import { closeDom, loadComponents, render, textOf, typeInto } from "../test-dom.ts";

const modules = await loadComponents(
  readdirSync(import.meta.dirname)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(import.meta.dirname, file)),
);
const HeaderEditorCard = modules["editor-header-card"].HeaderEditorCard as FunctionComponent<HeaderEditorProps>;

after(closeDom);

const noop = () => {};

// Renders the card with `header` and the given handlers (no-ops by default).
const renderCard = (header = headerEditorFixture, events: Partial<HeaderEditorEvents> = {}) =>
  render(
    createElement(HeaderEditorCard, {
      header,
      onFieldChange: noop,
      onLinkChange: noop,
      onAddLink: noop,
      onRemoveLink: noop,
      onMoveLink: noop,
      ...events,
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

// The URL inputs of the link rows, which have no <label> of their own.
const linkInputs = (container: HTMLElement) =>
  [...container.querySelectorAll('li input[aria-label$=" URL"]')].filter((input) => input instanceof window.HTMLInputElement);

// The label inputs of the link rows.
const labelInputs = (container: HTMLElement) =>
  [...container.querySelectorAll('li input[aria-label$=" label"]')].filter((input) => input instanceof window.HTMLInputElement);

test("the card's four fields have visible labels tied to their inputs, with email and tel types", async () => {
  const { container, unmount } = await renderCard();
  assert.equal(fieldInput(container, "Full name").type, "text");
  assert.equal(fieldInput(container, "Email").type, "email");
  assert.equal(fieldInput(container, "Contact number").type, "tel");
  assert.equal(fieldInput(container, "Location").type, "text");
  await unmount();
});

test("the card shows the design's values, the City-level hint and the link rows, in order", async () => {
  const { container, unmount } = await renderCard();
  assert.equal(fieldInput(container, "Full name").value, "Alex Rivera");
  assert.equal(fieldInput(container, "Email").value, "alex.rivera@email.com");
  assert.equal(fieldInput(container, "Contact number").value, "+63 912 345 6789");
  assert.equal(fieldInput(container, "Location").value, "Manila, Philippines");
  assert.deepEqual(
    [...container.querySelectorAll("label")].map((label) => textOf(label)),
    ["Full name", "Email", "Contact number", "Location"],
  );
  assert.ok(textOf(container).includes("City-level"), `no "City-level" in: ${textOf(container)}`);
  assert.deepEqual(
    linkInputs(container).map((input) => input.value),
    ["linkedin.com/in/alexrivera", "github.com/arivera"],
  );
  await unmount();
});

test("the link inputs sit in a group labelled by the visible Links heading, named by their position", async () => {
  const { container, unmount } = await renderCard();
  const group = container.querySelector('[role="group"]');
  assert.ok(group, "the links have no group");
  const heading = document.getElementById(group.getAttribute("aria-labelledby") ?? "");
  assert.equal(textOf(heading), "Links");
  assert.deepEqual(
    [...group.querySelectorAll("input")].map((input) => input.getAttribute("aria-label")),
    ["Link 1 URL", "Link 1 label", "Link 2 URL", "Link 2 label"],
  );
  for (const input of linkInputs(container)) assert.equal(input.type, "text");
  await unmount();
});

test("with no links, the card has no link rows", async () => {
  const { container, unmount } = await renderCard(headerEditorNoLinksFixture);
  assert.equal(linkInputs(container).length, 0);
  assert.equal(container.querySelector("li"), null);
  assert.equal(container.querySelector("ul"), null);
  assert.ok(textOf(container).includes("Links"), "the Links heading went away with the links");
  await unmount();
});

test("a long URL keeps its whole value in the input", async () => {
  const { container, unmount } = await renderCard(headerEditorLongUrlFixture);
  const [input] = linkInputs(container);
  assert.equal(input.value, headerEditorLongUrlFixture.links[0].url);
  await unmount();
});

test("the link inputs ask for URL keys and no text corrections", async () => {
  const { container, unmount } = await renderCard();
  for (const input of linkInputs(container)) {
    assert.equal(input.getAttribute("inputmode"), "url");
    assert.equal(input.getAttribute("autocapitalize"), "none");
    assert.equal(input.getAttribute("autocorrect"), "off");
    assert.equal(input.getAttribute("spellcheck"), "false");
  }
  await unmount();
});

test("the fixtures cover the design's links, no links and a long URL", () => {
  assert.equal(headerEditorFixture.links.length, 2);
  assert.equal(headerEditorNoLinksFixture.links.length, 0);
  assert.equal(headerEditorNoLinksFixture.fullName, headerEditorFixture.fullName);
  assert.ok(headerEditorLongUrlFixture.links[0].url.length > 100, "the long URL fixture isn't long");
});

test("the title row shows the lock and person icons, the Header heading and the Fixed at top badge, in order", async () => {
  const { container, unmount } = await renderCard();
  const heading = container.querySelector("h2");
  assert.ok(heading, "the card has no heading");
  assert.equal(textOf(heading), "Header");
  const row = heading.parentElement;
  assert.ok(row, "the heading has no title row");
  assert.equal(textOf(row), "HeaderFixed at top");
  const icons = [...row.querySelectorAll("svg")];
  assert.equal(icons.length, 2);
  assert.ok(icons[0].classList.contains("lucide-lock"), "the first icon is not the lock");
  assert.ok(icons[1].classList.contains("lucide-user"), "the second icon is not the person");
  assert.ok(icons[1].compareDocumentPosition(heading) & window.Node.DOCUMENT_POSITION_FOLLOWING, "the icons are not before the heading");
  for (const icon of icons) assert.equal(icon.getAttribute("aria-hidden"), "true");
  await unmount();
});

test("the title row has no drag handle or visibility switch", async () => {
  const { container, unmount } = await renderCard();
  const row = container.querySelector("h2")?.parentElement;
  assert.ok(row, "the heading has no title row");
  assert.equal(row.querySelector("svg.lucide-grip-vertical"), null, "the title row has a drag handle");
  assert.equal(row.querySelector("button, input"), null, "the title row has a control");
  assert.equal(row.querySelector('[role="switch"]'), null, "the title row has a switch");
  await unmount();
});

test("the card is a section named by its heading, with the fields under the title row", async () => {
  const { container, unmount } = await renderCard();
  const section = container.querySelector("section");
  assert.ok(section, "the card is not a section");
  const heading = document.getElementById(section.getAttribute("aria-labelledby") ?? "");
  assert.equal(textOf(heading), "Header");
  assert.equal(container.querySelector("header"), null, "the card has a <header>, which the app bar's tests look for");
  assert.equal(heading?.parentElement?.querySelector("input"), null, "an input sits in the title row");
  await unmount();
});

test("each link row has a drag handle and buttons named after the link's position", async () => {
  const { container, unmount } = await renderCard();
  const rows = [...container.querySelectorAll("li")];
  assert.equal(rows.length, 2);
  rows.forEach((row, index) => {
    const link = `link ${index + 1}`;
    assert.ok(row.querySelector("svg.lucide-grip-vertical"), `${link} has no drag handle`);
    assert.deepEqual(
      [...row.querySelectorAll("button")].map((button) => button.getAttribute("aria-label")),
      [`Move ${link} up`, `Move ${link} down`, `Remove ${link}`],
    );
  });
  await unmount();
});

test("up is disabled on the first link and down on the last; the rest stay enabled", async () => {
  // Three links, so the middle row shows both buttons enabled.
  const { container, unmount } = await renderCard(headerEditorLongUrlFixture);
  const disabled = [...container.querySelectorAll("li button")]
    .filter((button) => button instanceof window.HTMLButtonElement && button.disabled)
    .map((button) => button.getAttribute("aria-label"));
  assert.deepEqual(disabled, ["Move link 1 up", "Move link 3 down"]);
  await unmount();
});

test("the Add link button follows the rows, and is all that shows when there are no links", async () => {
  const withLinks = await renderCard();
  const button = [...withLinks.container.querySelectorAll("button")].at(-1);
  assert.equal(textOf(button ?? null), "Add link");
  await withLinks.unmount();

  const noLinks = await renderCard(headerEditorNoLinksFixture);
  const group = noLinks.container.querySelector('[role="group"]');
  assert.ok(group, "the links have no group");
  assert.deepEqual(
    [...group.querySelectorAll("button")].map((candidate) => textOf(candidate)),
    ["Add link"],
  );
  await noLinks.unmount();
});

test("typing in a field calls onFieldChange with its field and the new value", async () => {
  const calls: unknown[][] = [];
  const { container, unmount } = await renderCard(headerEditorFixture, {
    onFieldChange: (field, value) => calls.push([field, value]),
  });
  await typeInto(fieldInput(container, "Full name"), "Ada");
  await typeInto(fieldInput(container, "Email"), "ada@example.com");
  await typeInto(fieldInput(container, "Contact number"), "+1 555 0100");
  await typeInto(fieldInput(container, "Location"), "London");
  assert.deepEqual(calls, [
    ["fullName", "Ada"],
    ["email", "ada@example.com"],
    ["phone", "+1 555 0100"],
    ["location", "London"],
  ]);
  await unmount();
});

test("typing in a link input calls onLinkChange with the link's id and the new URL", async () => {
  const calls: unknown[][] = [];
  const { container, unmount } = await renderCard(headerEditorFixture, {
    onLinkChange: (id, patch) => calls.push([id, patch]),
  });
  await typeInto(linkInputs(container)[1], "gitlab.com/arivera");
  assert.deepEqual(calls, [["link-github", { url: "gitlab.com/arivera" }]]);
  await unmount();
});

test("each link row has a label input under its URL, showing the label and reporting what is typed", async () => {
  const calls: unknown[][] = [];
  const header = {
    ...headerEditorFixture,
    links: [{ ...headerEditorFixture.links[0], label: "LinkedIn" }, headerEditorFixture.links[1]],
  };
  const { container, unmount } = await renderCard(header, {
    onLinkChange: (id, patch) => calls.push([id, patch]),
  });
  const labels = labelInputs(container);
  assert.deepEqual(
    labels.map((input) => [input.getAttribute("aria-label"), input.value, input.type]),
    [
      ["Link 1 label", "LinkedIn", "text"],
      ["Link 2 label", "", "text"],
    ],
  );
  linkInputs(container).forEach((url, index) => {
    assert.ok(url.compareDocumentPosition(labels[index]) & window.Node.DOCUMENT_POSITION_FOLLOWING, `link ${index + 1}'s label is above its URL`);
    assert.equal(url.closest("li"), labels[index].closest("li"), `link ${index + 1}'s label is in another row`);
  });
  await typeInto(labels[1], "GitHub");
  assert.deepEqual(calls, [["link-github", { label: "GitHub" }]]);
  await unmount();
});

test("apart from the label input and the warning, a link row has the markup it had before", async () => {
  const { container, unmount } = await render(
    createElement(HeaderEditorCard, {
      header: headerEditorFixture,
      linkWarnings: { "link-github": "This doesn't look like a web address." },
      onFieldChange: noop,
      onLinkChange: noop,
      onAddLink: noop,
      onRemoveLink: noop,
      onMoveLink: noop,
    }),
  );
  const rows = [...container.querySelectorAll("li")];
  assert.equal(rows.length, 2);
  rows.forEach((row, index) => {
    const link = `link ${index + 1}`;
    const clone = row.cloneNode(true);
    assert.ok(clone instanceof window.HTMLLIElement);
    // Take out what this ticket added: the label input (with its wrapper), the warning and the URL's description.
    clone.querySelector(`input[aria-label="Link ${index + 1} label"]`)?.parentElement?.remove();
    clone.querySelector("p")?.remove();
    clone.querySelector("input")?.removeAttribute("aria-describedby");
    assert.equal(row.className, "flex items-center gap-2");
    assert.deepEqual(
      [...clone.children].map((child) => [child.tagName.toLowerCase(), child.getAttribute("class")]),
      [
        ["svg", "lucide lucide-grip-vertical size-4 shrink-0 text-subtle"],
        ["div", "min-w-0 flex-1"],
        ["div", "-mr-1 flex shrink-0 items-center gap-0.5"],
      ],
    );
    const content = clone.children[1];
    assert.equal(content.children.length, 1, `${link}'s content has more than its URL input`);
    const url = content.children[0];
    assert.ok(url instanceof window.HTMLInputElement, `${link}'s content is not its URL input`);
    assert.deepEqual(
      Object.fromEntries([...url.attributes].map((attribute) => [attribute.name, attribute.value])),
      {
        type: "text",
        inputmode: "url",
        autocapitalize: "none",
        autocorrect: "off",
        spellcheck: "false",
        "aria-label": `Link ${index + 1} URL`,
        value: headerEditorFixture.links[index].url,
        class:
          "h-9 w-full min-w-0 rounded-xl border border-subtle/40 bg-background px-3 text-sm text-ellipsis text-foreground focus-visible:border-accent focus-visible:outline-1 focus-visible:outline-accent",
      },
    );
    assert.deepEqual(
      [...clone.querySelectorAll("button")].map((button) => button.getAttribute("aria-label")),
      [`Move ${link} up`, `Move ${link} down`, `Remove ${link}`],
    );
  });
  await unmount();
});

test("a link's warning shows under its URL input, which it describes", async () => {
  const { container, unmount } = await render(
    createElement(HeaderEditorCard, {
      header: headerEditorFixture,
      linkWarnings: { "link-github": "This doesn't look like a web address." },
      onFieldChange: noop,
      onLinkChange: noop,
      onAddLink: noop,
      onRemoveLink: noop,
      onMoveLink: noop,
    }),
  );
  const [first, second] = linkInputs(container);
  const warning = second.nextElementSibling;
  assert.ok(warning instanceof window.HTMLParagraphElement, "no warning under the second link's URL input");
  assert.equal(textOf(warning), "This doesn't look like a web address.");
  assert.ok(warning.id, "the warning has no id");
  assert.equal(second.getAttribute("aria-describedby"), warning.id);
  assert.equal(first.getAttribute("aria-describedby"), null, "a link with no warning is described");
  assert.ok(!(first.nextElementSibling instanceof window.HTMLParagraphElement), "a link with no warning has text under its input");
  await unmount();
});

test("with no warnings, the link rows have no warning text and no description", async () => {
  const { container, unmount } = await renderCard();
  assert.equal(container.querySelector("li p"), null);
  for (const input of linkInputs(container)) assert.equal(input.getAttribute("aria-describedby"), null);
  await unmount();
});

test("the link buttons and Add link call their handlers with the link's id", async () => {
  const calls: unknown[][] = [];
  const { container, unmount } = await renderCard(headerEditorFixture, {
    onAddLink: () => calls.push(["add"]),
    onRemoveLink: (id) => calls.push(["remove", id]),
    onMoveLink: (id, direction) => calls.push(["move", id, direction]),
  });
  const click = async (name: string) => {
    const button = [...container.querySelectorAll("button")].find(
      (candidate) => candidate.getAttribute("aria-label") === name || textOf(candidate) === name,
    );
    assert.ok(button, `no ${name} button`);
    await act(async () => button.click());
  };
  await click("Move link 1 down");
  await click("Move link 2 up");
  await click("Remove link 1");
  await click("Add link");
  assert.deepEqual(calls, [["move", "link-linkedin", "down"], ["move", "link-github", "up"], ["remove", "link-linkedin"], ["add"]]);
  await unmount();
});

test("without a sortable list, the link grips are not buttons", async () => {
  const { container, unmount } = await renderCard();
  const grips = container.querySelectorAll("li svg.lucide-grip-vertical");
  assert.equal(grips.length, headerEditorFixture.links.length, "not every link row has a grip");
  for (const grip of grips) {
    assert.equal(grip.closest("button"), null, "a grip is a button, a keyboard stop that does nothing");
  }
  await unmount();
});

test("a sortable list gets the link ids and its move handler, and hands each row its binding without changing the row", async () => {
  const plain = await renderCard(headerEditorLongUrlFixture);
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
  const { container, unmount } = await render(
    createElement(HeaderEditorCard, {
      header: headerEditorLongUrlFixture,
      sortableLinks: { List, onMove },
      onFieldChange: noop,
      onLinkChange: noop,
      onAddLink: noop,
      onRemoveLink: noop,
      onMoveLink: noop,
    }),
  );
  const last = received.at(-1);
  assert.deepEqual(last?.ids, ["link-long", "link-linkedin", "link-github"]);
  assert.ok(last?.onMove === onMove, "the list didn't get the card's move handler");
  assert.equal(last?.listClassName, plainListClass, "the list doesn't draw its <ul> as the plain list does");
  assert.equal(container.querySelectorAll("ul").length, 1, "the card wraps the list's <ul> in a list of its own");
  const rows = [...container.querySelectorAll("ul > li")];
  assert.equal(rows.length, 3);
  rows.forEach((row, index) => {
    const link = `link ${index + 1}`;
    assert.ok(rowRefs[index] === row, `${link}'s ref is not its row`);
    assert.equal(row.getAttribute("style"), `transform: translate3d(0px, ${index}px, 0);`);
    const handle = row.firstElementChild;
    assert.ok(handle instanceof window.HTMLButtonElement, `${link}'s grip is not a button`);
    assert.ok(handleRefs[index] === handle, `${link}'s handle ref is not its drag button`);
    assert.equal(handle.getAttribute("aria-label"), `Drag ${link}`);
    assert.equal(handle.getAttribute("aria-roledescription"), "sortable");
    // Unwrapped and without its transform, the row is the plain list's row.
    const clone = row.cloneNode(true);
    assert.ok(clone instanceof window.HTMLLIElement);
    clone.removeAttribute("style");
    const button = clone.firstElementChild;
    assert.ok(button, `${link} is empty`);
    button.replaceWith(...button.childNodes);
    assert.equal(clone.outerHTML, plainRows[index], `${link}'s content changed`);
  });
  await unmount();
});

test("the card and its shared components import no store or storage", () => {
  // Only the presentational pieces: React, the icons, the other editor components, types and the naming helper.
  const allowed = /^(react|lucide-react|@\/components\/editor\/editor-[\w-]+|@\/lib\/(editor-fixture|unique-names))$/;
  for (const file of readdirSync(import.meta.dirname).filter((name) => name.endsWith(".tsx"))) {
    const source = readFileSync(join(import.meta.dirname, file), "utf8");
    for (const [, specifier] of source.matchAll(/from "([^"]+)"/g)) {
      assert.match(specifier, allowed, `${file} imports ${specifier}`);
    }
  }
});

test("every input in the card has a name", async () => {
  const { container, unmount } = await renderCard();
  const inputs = [...container.querySelectorAll("input")];
  assert.ok(inputs.length > 0, "the card has no inputs");
  for (const input of inputs) {
    const named = (input.labels?.length ?? 0) > 0 || input.getAttribute("aria-label");
    assert.ok(named, `the input showing "${input.value}" has no label`);
  }
  await unmount();
});

test("the Links heading has the same typography as a field label", async () => {
  const { container, unmount } = await renderCard();
  const heading = [...container.querySelectorAll("p")].find((candidate) => textOf(candidate) === "Links");
  assert.ok(heading, 'no "Links" heading');
  const label = fieldInput(container, "Full name").labels?.[0];
  assert.ok(label, 'no "Full name" label');
  const typography = (element: Element) => [...element.classList].filter((name) => name !== "mb-1").sort();
  assert.deepEqual(typography(heading), typography(label));
  await unmount();
});
