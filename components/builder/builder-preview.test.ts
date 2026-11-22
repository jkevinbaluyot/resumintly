import { after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement, type FunctionComponent, type ReactNode } from "react";
import { exampleResume } from "../../lib/example-resume.ts";
import { harvardOnRequestFixture } from "../../lib/harvard-fixture.ts";
import { RESUME_RECOVERY_KEY, RESUME_STORAGE_KEY, RESUME_STORE_VERSION } from "../../lib/resume-storage.ts";
import { createEmptyResume } from "../../lib/resume-schema.ts";
import type { Resume } from "../../lib/resume-schema.ts";
import { closeDom, loadComponents, render, textOf } from "../test-dom.ts";

const componentsDir = join(import.meta.dirname, "..");
const templateDir = join(componentsDir, "harvard-template");

// jsdom lays nothing out, so Paged.js can't paginate here: the fonts never finish loading,
// and the preview keeps showing the template it would paginate.
Object.defineProperty(document, "fonts", { value: { ready: new Promise(() => {}) } });

// The preview, the paginator it loads, the store provider and the template components.
const modules = await loadComponents([
  join(import.meta.dirname, "builder-preview.tsx"),
  join(import.meta.dirname, "builder-paged-preview.tsx"),
  join(import.meta.dirname, "builder-preview-boundary.tsx"),
  join(import.meta.dirname, "builder-resume-sheet.tsx"),
  join(import.meta.dirname, "builder-unsplit-resume.tsx"),
  join(componentsDir, "resume-store-provider.tsx"),
  ...readdirSync(templateDir)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(templateDir, file)),
]);
const BuilderPreview = modules["builder-preview"].BuilderPreview as FunctionComponent;
const ResumeStoreProvider = modules["resume-store-provider"].ResumeStoreProvider as FunctionComponent<{
  children: ReactNode;
}>;
const useResumeStore = modules["resume-store-provider"].useResumeStore as <T>(
  selector: (state: { resume: Resume }) => T,
) => T;

afterEach(() => localStorage.clear());
after(closeDom);

// Saves `resume` where the store provider reads it back after mount.
const saveResume = (resume: Resume) =>
  localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify({ state: { resume }, version: RESUME_STORE_VERSION }));

// Renders the preview inside the store provider, after the saved resume is read back.
const renderPreview = () => render(createElement(ResumeStoreProvider, null, createElement(BuilderPreview)));

// The template's root, which carries the resume's accent.
const templateRoot = (container: HTMLElement) => {
  const root = container.querySelector("[style*='--resume-accent']");
  assert.ok(root instanceof window.HTMLElement, "the preview rendered no template");
  return root;
};

test("the preview shows the store's name in its accent colour and the contact line in black", async () => {
  saveResume({
    ...exampleResume,
    settings: { ...exampleResume.settings, accentColor: "#7A1F1F" },
    header: {
      fullName: "Ada Lovelace",
      email: "ada@example.com",
      phone: "+44 20 7946 0000",
      location: "London",
      links: [],
    },
  });
  const { container, unmount } = await renderPreview();

  assert.equal(templateRoot(container).style.getPropertyValue("--resume-accent"), "#7A1F1F");

  const name = container.querySelector("header h1");
  assert.ok(name, "the preview has no name");
  assert.equal(textOf(name), "Ada Lovelace");
  assert.match(name.className, /\btext-resume-accent\b/, "the name is not in the accent colour");

  const contact = container.querySelector("header p");
  assert.ok(contact, "the preview has no contact line");
  assert.equal(textOf(contact), "ada@example.com · +44 20 7946 0000 · London");
  // The contact line takes its colour from the nearest coloured ancestor: the resume's black ink.
  const coloured = contact.closest('[class*="text-ink"], [class*="text-resume-accent"]');
  assert.ok(coloured, "the contact line has no colour");
  assert.match(coloured.className, /\btext-ink\b/, "the contact line is not black");
  assert.equal(coloured, templateRoot(container), "the contact line should inherit the resume's colour");
  await unmount();
});

test("the preview shows the store's body sections in its section order, with References last", async () => {
  saveResume({
    ...exampleResume,
    settings: { ...exampleResume.settings, sectionOrder: ["skills", "experience", "education", "summary"] },
  });
  const { container, unmount } = await renderPreview();
  assert.deepEqual(
    [...container.querySelectorAll("h2")].map(textOf),
    ["Skills", "Experience", "Education", "Summary", "References"],
  );
  await unmount();
});

test("with references on request, the preview shows only the line and the store keeps the entries", async () => {
  saveResume(harvardOnRequestFixture);
  // Reads the store's references next to the preview, after the saved resume is read back.
  let storedReferences: Resume["references"] | undefined;
  const ReferencesProbe = () => {
    storedReferences = useResumeStore((state) => state.resume.references);
    return null;
  };
  const { container, unmount } = await render(
    createElement(ResumeStoreProvider, null, createElement(BuilderPreview), createElement(ReferencesProbe)),
  );

  const section = [...container.querySelectorAll("section")].find(
    (element) => textOf(element.querySelector("h2")) === "References",
  );
  assert.ok(section, "no References section");
  assert.deepEqual(
    [...section.children].filter((element) => element.tagName !== "H2").map(textOf),
    ["References available upon request."],
  );
  const text = container.textContent ?? "";
  for (const { name, email, phone } of harvardOnRequestFixture.references.items) {
    for (const value of [name, email, phone]) {
      assert.ok(!text.includes(value), `${value} still shows`);
    }
  }
  assert.deepEqual(storedReferences, harvardOnRequestFixture.references, "the store lost the references");
  await unmount();
});

test("the preview shows the example resume when nothing is saved", async () => {
  const { container, unmount } = await renderPreview();
  assert.equal(textOf(container.querySelector("header h1")), "Alex Rivera");
  assert.equal(
    templateRoot(container).style.getPropertyValue("--resume-accent"),
    exampleResume.settings.accentColor,
  );
  // After unmount, which writes any pending save.
  await unmount();
  assert.equal(localStorage.getItem(RESUME_STORAGE_KEY), null, "the example was saved before any edit");
});

test("the store opens with its own copy of the example resume", async () => {
  const before = structuredClone(exampleResume);
  let storedResume: Resume | undefined;
  const ResumeProbe = () => {
    storedResume = useResumeStore((state) => state.resume);
    return null;
  };
  const { unmount } = await render(createElement(ResumeStoreProvider, null, createElement(ResumeProbe)));
  assert.ok(storedResume, "the store has no resume");
  assert.deepEqual(storedResume, exampleResume);

  storedResume.header.fullName = "Ada Lovelace";
  assert.deepEqual(exampleResume, before, "a change to the store's resume reached the example");
  await unmount();
});

test("the preview shows a saved resume instead of the example", async () => {
  saveResume({ ...exampleResume, header: { ...exampleResume.header, fullName: "Ada Lovelace" } });
  const { container, unmount } = await renderPreview();
  assert.equal(textOf(container.querySelector("header h1")), "Ada Lovelace");
  assert.ok(!(container.textContent ?? "").includes(exampleResume.header.fullName), "the example still shows");
  await unmount();
});

for (const [label, raw] of [
  ["not JSON", "not json"],
  [
    "a resume that fails the schema",
    JSON.stringify({ state: { resume: { ...exampleResume, schemaVersion: 3 } }, version: RESUME_STORE_VERSION }),
  ],
]) {
  test(`the preview shows the empty resume, not the example, when the saved value is ${label}`, async () => {
    localStorage.setItem(RESUME_STORAGE_KEY, raw);
    const { container, unmount } = await renderPreview();
    assert.equal(textOf(container.querySelector("header h1")), "");
    assert.equal(container.querySelector("h2"), null, "the empty resume shows a section");
    assert.equal(
      templateRoot(container).style.getPropertyValue("--resume-accent"),
      createEmptyResume().settings.accentColor,
    );
    assert.ok(!(container.textContent ?? "").includes(exampleResume.header.fullName), "the example shows");
    assert.equal(localStorage.getItem(RESUME_RECOVERY_KEY), raw, "the raw value was not kept for recovery");
    await unmount();
  });
}

test("before the saved resume is read back, the preview prerenders a blank A4 placeholder", async () => {
  saveResume({ ...exampleResume, header: { ...exampleResume.header, fullName: "Ada Lovelace" } });
  const { renderToString } = await import("react-dom/server");
  const container = document.createElement("div");
  container.innerHTML = renderToString(
    createElement(ResumeStoreProvider, null, createElement(BuilderPreview)),
  );
  const placeholder = container.firstElementChild;
  assert.ok(placeholder instanceof window.HTMLElement, "the preview prerendered nothing");
  // A generic <div> can't be named, so the label is only announced with a role.
  assert.equal(placeholder.getAttribute("role"), "status");
  assert.equal(placeholder.getAttribute("aria-busy"), "true");
  assert.equal(placeholder.getAttribute("aria-label"), "Loading resume preview");
  for (const utility of ["w-[210mm]", "h-[297mm]", "bg-paper"]) {
    assert.ok(placeholder.classList.contains(utility), `the placeholder has no ${utility}`);
  }
  assert.equal(textOf(placeholder), "", "the placeholder shows text");
  assert.equal(container.querySelector("article, h1, h2"), null, "the placeholder shows resume markup");
});
