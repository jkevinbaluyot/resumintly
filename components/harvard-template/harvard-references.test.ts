import { after, test } from "node:test";
import assert from "node:assert/strict";
import { harvardOnRequestFixture, harvardResumeFixture } from "../../lib/harvard-fixture.ts";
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
  const { container, unmount } = await renderTemplate(harvardResumeFixture);
  const text = textOf(referencesSection(container));
  assert.ok(!text.includes("References available upon request."));
  for (const { name } of harvardResumeFixture.references.items) {
    assert.ok(text.includes(name), `${name} is missing`);
  }
  await unmount();
});

test("the sheets keep the footers 1 / 2 and 2 / 2 with references on request", async () => {
  const { container, unmount } = await renderTemplate(harvardOnRequestFixture);
  assert.deepEqual([...container.querySelectorAll("article footer")].map(textOf), ["1 / 2", "2 / 2"]);
  await unmount();
});
