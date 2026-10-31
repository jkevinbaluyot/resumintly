import { after, test } from "node:test";
import assert from "node:assert/strict";
import { exampleResume } from "../../lib/example-resume.ts";
import { harvardOnRequestFixture } from "../../lib/harvard-fixture.ts";
import { closeDom, renderTemplate, textOf } from "./harvard-test-dom.ts";

after(closeDom);

// The rendered References section, found by its heading.
const referencesSection = (container: HTMLElement) => {
  const section = [...container.querySelectorAll("section")].find(
    (element) => textOf(element.querySelector("h2")) === "References",
  );
  assert.ok(section, "no References section");
  return section;
};

test("with references.mode onRequest, References shows only the on-request line", async () => {
  const { container, unmount } = await renderTemplate(harvardOnRequestFixture);
  const section = referencesSection(container);
  const content = [...section.children].filter((element) => element.tagName !== "H2");
  assert.deepEqual(content.map(textOf), ["References available upon request."]);
  for (const { name, email } of harvardOnRequestFixture.references.items) {
    assert.ok(!(container.textContent ?? "").includes(name), `${name} still shows`);
    assert.ok(!(container.textContent ?? "").includes(email), `${email} still shows`);
  }
  await unmount();
});

test("with references.mode full, References lists every reference", async () => {
  const { container, unmount } = await renderTemplate(exampleResume);
  const text = textOf(referencesSection(container));
  assert.ok(!text.includes("References available upon request."));
  for (const { name } of exampleResume.references.items) {
    assert.ok(text.includes(name), `${name} is missing`);
  }
  await unmount();
});

test("with references on request, References still shows last", async () => {
  const { container, unmount } = await renderTemplate(harvardOnRequestFixture);
  assert.equal(textOf([...container.querySelectorAll("h2")].at(-1) ?? null), "References");
  await unmount();
});

test("with references on request and no entries, References still shows the on-request line", async () => {
  const resume = { ...harvardOnRequestFixture, references: { ...harvardOnRequestFixture.references, items: [] } };
  const { container, unmount } = await renderTemplate(resume);
  const content = [...referencesSection(container).children].filter((element) => element.tagName !== "H2");
  assert.deepEqual(content.map(textOf), ["References available upon request."]);
  await unmount();
});

test("hidden References on request drop their section and the on-request line", async () => {
  const resume = { ...harvardOnRequestFixture, references: { ...harvardOnRequestFixture.references, visible: false } };
  const { container, unmount } = await renderTemplate(resume);
  assert.ok(![...container.querySelectorAll("h2")].some((heading) => textOf(heading) === "References"));
  assert.ok(!(container.textContent ?? "").includes("References available upon request."));
  await unmount();
});
