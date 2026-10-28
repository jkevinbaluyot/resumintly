import { after, test } from "node:test";
import assert from "node:assert/strict";
import { harvardResumeFixture } from "../../lib/harvard-fixture.ts";
import { closeDom, renderTemplate, templateSources } from "./harvard-test-dom.ts";

after(closeDom);

test("HarvardTemplate takes its accent from resume.settings.accentColor", async () => {
  for (const accentColor of ["#1F3A5F", "#7A1F2B"]) {
    const resume = { ...harvardResumeFixture, settings: { ...harvardResumeFixture.settings, accentColor } };
    const { container, unmount } = await renderTemplate(resume);
    const root = container.firstElementChild;
    assert.ok(root instanceof window.HTMLElement, "the template rendered nothing");
    assert.equal(root.style.getPropertyValue("--resume-accent"), accentColor);
    assert.match(root.className, /\[print-color-adjust:exact\]/, "the resume root doesn't print its colours");
    await unmount();
  }
});

test("the Harvard template is presentational: no store, client code or hooks", () => {
  assert.ok(Object.keys(templateSources).length > 0, "no template components found");
  for (const [file, source] of Object.entries(templateSources)) {
    assert.doesNotMatch(source, /resume-store|zustand/, `${file} imports the store`);
    assert.doesNotMatch(source, /^["']use client["']/m, `${file} is a client component`);
    assert.doesNotMatch(source, /\buse[A-Z]\w*\(/, `${file} calls a hook`);
    assert.doesNotMatch(source, /\b(window|localStorage|document)\./, `${file} reads browser globals`);
  }
});
