import { test } from "node:test";
import assert from "node:assert/strict";
import { createResumeStore } from "./resume-store.ts";
import { ResumeSchema, createEmptyResume } from "./resume-schema.ts";
import type { Resume } from "./resume-schema.ts";
import { RESUME_STORAGE_KEY, createResumeStorage } from "./resume-storage.ts";

function resumeWithEducation(ids: string[]): Resume {
  const resume = createEmptyResume();
  resume.education.items = ids.map((id) => ({
    id,
    school: `School ${id}`,
    location: "",
    degree: "",
    dates: "",
  }));
  return resume;
}

function educationIds(resume: Resume): string[] {
  return resume.education.items.map((item) => item.id);
}

test("a new store holds the empty resume", () => {
  const store = createResumeStore();
  assert.deepEqual(store.getState().resume, createEmptyResume());
});

test("a store can start from a given resume", () => {
  const initial = resumeWithEducation(["a", "b"]);
  const store = createResumeStore({ initialResume: initial });
  assert.deepEqual(store.getState().resume, initial);
});

test("updateHeader merges fields into the header", () => {
  const store = createResumeStore();
  store.getState().updateHeader({ fullName: "Ada Lovelace" });
  store.getState().updateHeader({ email: "ada@example.com" });
  const { header } = store.getState().resume;
  assert.equal(header.fullName, "Ada Lovelace");
  assert.equal(header.email, "ada@example.com");
  assert.deepEqual(header.links, []);
});

test("updateSummary and updateSettings merge their fields", () => {
  const store = createResumeStore();
  store.getState().updateSummary({ text: "Mathematician." });
  store.getState().updateSettings({ accentColor: "#1A2B3C" });
  const { summary, settings } = store.getState().resume;
  assert.deepEqual(summary, { visible: true, text: "Mathematician." });
  assert.equal(settings.accentColor, "#1A2B3C");
  assert.equal(settings.template, "harvard");
});

test("updateSummary with only a text changes the text and keeps the summary hidden or shown as it was", () => {
  const store = createResumeStore();
  store.getState().setSectionVisible("summary", false);
  store.getState().updateSummary({ text: "**Led** a *team*" });
  assert.deepEqual(store.getState().resume.summary, { visible: false, text: "**Led** a *team*" });
});

test("setSectionVisible toggles a section's visibility", () => {
  const store = createResumeStore();
  store.getState().setSectionVisible("skills", false);
  store.getState().setSectionVisible("summary", false);
  const { resume } = store.getState();
  assert.equal(resume.skills.visible, false);
  assert.equal(resume.summary.visible, false);
  assert.equal(resume.education.visible, true);
});

test("setReferencesMode changes the references mode", () => {
  const store = createResumeStore();
  store.getState().setReferencesMode("onRequest");
  assert.equal(store.getState().resume.references.mode, "onRequest");
});

test("switching the references mode to onRequest and back to full keeps the entries unchanged", () => {
  const initial = createEmptyResume();
  initial.references.items = [
    { id: "a", name: "Ada Lovelace", title: "Mathematician", company: "Analytical Engines", email: "ada@example.com", phone: "555-0100" },
    { id: "b", name: "Charles Babbage", title: "Engineer", company: "Difference Engines", email: "", phone: "" },
  ];
  const store = createResumeStore({ initialResume: initial });
  const before = structuredClone(store.getState().resume.references.items);
  store.getState().setReferencesMode("onRequest");
  store.getState().setReferencesMode("full");
  const { references } = store.getState().resume;
  assert.equal(references.mode, "full");
  assert.deepEqual(references.items, before);
});

test("addItem appends a blank item with a fresh id to each list section", () => {
  const store = createResumeStore();
  for (const section of ["education", "experience", "skills", "references"] as const) {
    const first = store.getState().addItem(section);
    const second = store.getState().addItem(section);
    const items = store.getState().resume[section].items;
    assert.deepEqual(
      items.map((item) => item.id),
      [first, second],
      section,
    );
    assert.notEqual(first, second);
  }
  assert.equal(ResumeSchema.safeParse(store.getState().resume).success, true);
});

test("addLink appends a blank link with a fresh id and returns it", () => {
  const store = createResumeStore();
  const first = store.getState().addLink();
  const second = store.getState().addLink();
  assert.deepEqual(store.getState().resume.header.links, [
    { id: first, url: "" },
    { id: second, url: "" },
  ]);
  assert.notEqual(first, second);
  assert.equal(ResumeSchema.safeParse(store.getState().resume).success, true);
});

test("updateLink stores the URL exactly as typed", () => {
  const store = createResumeStore();
  const id = store.getState().addLink();
  store.getState().updateLink(id, { url: "github.com/x" });
  assert.deepEqual(store.getState().resume.header.links, [{ id, url: "github.com/x" }]);
  assert.equal(ResumeSchema.safeParse(store.getState().resume).success, true);
});

test("updateLink merges a label into the link with the given id", () => {
  const store = createResumeStore();
  const first = store.getState().addLink();
  const second = store.getState().addLink();
  store.getState().updateLink(second, { label: "GitHub" });
  assert.deepEqual(store.getState().resume.header.links, [
    { id: first, url: "" },
    { id: second, url: "", label: "GitHub" },
  ]);
});

test("updateLink ignores an unsafe URL but applies the rest of the patch", () => {
  const store = createResumeStore();
  const id = store.getState().addLink();
  store.getState().updateLink(id, { url: "https://example.com" });
  store.getState().updateLink(id, { url: "javascript:alert(1)", label: "Site" });
  assert.deepEqual(store.getState().resume.header.links, [{ id, url: "https://example.com", label: "Site" }]);
  assert.equal(ResumeSchema.safeParse(store.getState().resume).success, true);
});

test("updateLink with an unknown id changes nothing", () => {
  const store = createResumeStore();
  const id = store.getState().addLink();
  store.getState().updateLink("missing", { url: "github.com/x", label: "GitHub" });
  assert.deepEqual(store.getState().resume.header.links, [{ id, url: "" }]);
});

test("removeLink removes only the link with the given id", () => {
  const store = createResumeStore();
  const first = store.getState().addLink();
  const second = store.getState().addLink();
  const third = store.getState().addLink();
  store.getState().removeLink(second);
  assert.deepEqual(store.getState().resume.header.links, [
    { id: first, url: "" },
    { id: third, url: "" },
  ]);
});

test("removeLink with an unknown id changes nothing", () => {
  const store = createResumeStore();
  const id = store.getState().addLink();
  store.getState().removeLink("missing");
  assert.deepEqual(store.getState().resume.header.links, [{ id, url: "" }]);
});

test("updateItem merges fields into the item with the given id", () => {
  const store = createResumeStore();
  const id = store.getState().addItem("experience");
  store.getState().updateItem("experience", id, { company: "Engine Co", bullets: [{ id: "bullet-1", text: "Built it" }] });
  const [item] = store.getState().resume.experience.items;
  assert.equal(item.id, id);
  assert.equal(item.company, "Engine Co");
  assert.deepEqual(item.bullets, [{ id: "bullet-1", text: "Built it" }]);
});

test("updateItem on education patches only the entry with the given id", () => {
  const initial = resumeWithEducation(["a", "b", "c"]);
  const store = createResumeStore({ initialResume: initial });
  store.getState().updateItem("education", "b", { school: "Ateneo", dates: "2012 – 2016" });
  const [a, b, c] = initial.education.items;
  assert.deepEqual(store.getState().resume.education.items, [a, { ...b, school: "Ateneo", dates: "2012 – 2016" }, c]);
});

test("removeItem removes the item with the given id", () => {
  const store = createResumeStore({ initialResume: resumeWithEducation(["a", "b", "c"]) });
  store.getState().removeItem("education", "b");
  assert.deepEqual(educationIds(store.getState().resume), ["a", "c"]);
});

test("moveItem moves an item forward by index", () => {
  const store = createResumeStore({ initialResume: resumeWithEducation(["a", "b", "c", "d"]) });
  store.getState().moveItem("education", 0, 2);
  assert.deepEqual(educationIds(store.getState().resume), ["b", "c", "a", "d"]);
});

test("moveItem moves an item backward by index", () => {
  const store = createResumeStore({ initialResume: resumeWithEducation(["a", "b", "c", "d"]) });
  store.getState().moveItem("education", 3, 1);
  assert.deepEqual(educationIds(store.getState().resume), ["a", "d", "b", "c"]);
});

test("moveItem moves an item to the last index", () => {
  const store = createResumeStore({ initialResume: resumeWithEducation(["a", "b", "c"]) });
  store.getState().moveItem("education", 0, 2);
  assert.deepEqual(educationIds(store.getState().resume), ["b", "c", "a"]);
});

test("moveItem works on every list section", () => {
  const store = createResumeStore();
  for (const section of ["education", "experience", "skills", "references"] as const) {
    const first = store.getState().addItem(section);
    const second = store.getState().addItem(section);
    store.getState().moveItem(section, 1, 0);
    assert.deepEqual(
      store.getState().resume[section].items.map((item) => item.id),
      [second, first],
      section,
    );
  }
});

test("moveItem with out-of-range or equal indexes leaves the state unchanged", () => {
  const store = createResumeStore({ initialResume: resumeWithEducation(["a", "b", "c"]) });
  const before = store.getState();
  let notified = 0;
  store.subscribe(() => {
    notified += 1;
  });
  for (const [from, to] of [
    [1, 1],
    [-1, 0],
    [0, -1],
    [3, 0],
    [0, 3],
    [0.5, 1],
  ]) {
    store.getState().moveItem("education", from, to);
  }
  assert.equal(store.getState(), before);
  assert.equal(notified, 0);
});

test("moveItem builds new arrays and leaves the previous state untouched", () => {
  const store = createResumeStore({ initialResume: resumeWithEducation(["a", "b", "c"]) });
  const before = store.getState().resume;
  const beforeItems = before.education.items;
  store.getState().moveItem("education", 2, 0);
  const after = store.getState().resume;
  assert.notEqual(after, before);
  assert.notEqual(after.education, before.education);
  assert.notEqual(after.education.items, beforeItems);
  assert.deepEqual(educationIds(before), ["a", "b", "c"]);
  assert.equal(after.education.items[0], beforeItems[2]);
  assert.equal(after.experience, before.experience);
});

test("item actions do not mutate the previous resume", () => {
  const store = createResumeStore({ initialResume: resumeWithEducation(["a", "b"]) });
  const before = store.getState().resume;
  const snapshot = structuredClone(before);
  store.getState().addItem("education");
  const link = store.getState().addLink();
  const afterAdd = store.getState().resume;
  const afterAddSnapshot = structuredClone(afterAdd);
  store.getState().updateLink(link, { url: "github.com/x" });
  store.getState().removeLink(link);
  assert.deepEqual(afterAdd, afterAddSnapshot);
  store.getState().updateItem("education", "a", { school: "Changed" });
  store.getState().removeItem("education", "b");
  store.getState().updateHeader({ fullName: "Changed" });
  assert.deepEqual(before, snapshot);
});

test("startBlank resets to the empty resume but keeps the accent colour", () => {
  const store = createResumeStore({ initialResume: resumeWithEducation(["a", "b"]) });
  store.getState().updateHeader({ fullName: "Ada Lovelace" });
  store.getState().updateSettings({
    accentColor: "#1A2B3C",
    sectionOrder: [...createEmptyResume().settings.sectionOrder].reverse(),
  });

  store.getState().startBlank();

  const empty = createEmptyResume();
  assert.deepEqual(store.getState().resume, {
    ...empty,
    settings: { ...empty.settings, accentColor: "#1A2B3C" },
  });
});

test("replaceResume replaces the whole resume", () => {
  const store = createResumeStore({ initialResume: resumeWithEducation(["a"]) });
  const next = resumeWithEducation(["x", "y"]);
  next.header.fullName = "Imported Person";
  store.getState().replaceResume(next);
  assert.deepEqual(store.getState().resume, next);
});

test("replacements counts whole-resume swaps and not edits", () => {
  const store = createResumeStore({ initialResume: resumeWithEducation(["a"]) });
  assert.equal(store.getState().replacements, 0);
  store.getState().addItem("education");
  store.getState().updateItem("education", "a", { school: "Changed" });
  store.getState().removeItem("education", "a");
  store.getState().updateHeader({ fullName: "Ada Lovelace" });
  assert.equal(store.getState().replacements, 0, "an edit counted as a replacement");

  store.getState().replaceResume(resumeWithEducation(["a"]));
  assert.equal(store.getState().replacements, 1, "replaceResume didn't count");
  store.getState().startBlank();
  assert.equal(store.getState().replacements, 2, "startBlank didn't count");
  store.getState().clearResume();
  assert.equal(store.getState().replacements, 3, "clearResume didn't count");
});

test("replacements is not saved with the resume", () => {
  const saved = new Map<string, string>();
  const storage = createResumeStorage({
    get length() {
      return saved.size;
    },
    key: (index) => [...saved.keys()][index] ?? null,
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => void saved.set(key, String(value)),
    removeItem: (key) => void saved.delete(key),
    clear: () => saved.clear(),
  });
  const store = createResumeStore({ initialResume: resumeWithEducation(["a"]), storage });
  store.getState().replaceResume(resumeWithEducation(["b"]));
  const persisted = JSON.parse(saved.get(RESUME_STORAGE_KEY) ?? "null");
  assert.ok(persisted, "replaceResume saved nothing");
  assert.ok(!("replacements" in persisted.state), "replacements was saved");
});
