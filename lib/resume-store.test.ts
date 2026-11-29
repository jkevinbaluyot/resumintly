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

function resumeWithSkills(): Resume {
  const resume = createEmptyResume();
  resume.skills.items = [
    {
      id: "languages",
      label: "Languages",
      items: [
        { id: "languages-ts", text: "TypeScript" },
        { id: "languages-go", text: "Go" },
      ],
    },
    { id: "tools", label: "Tools", items: [{ id: "tools-git", text: "Git" }] },
  ];
  return resume;
}

function resumeWithExperience(): Resume {
  const resume = createEmptyResume();
  resume.experience.items = [
    {
      id: "acme",
      company: "Acme",
      title: "Engineer",
      location: "",
      dates: "",
      bullets: [
        { id: "acme-1", text: "Shipped" },
        { id: "acme-2", text: "Led" },
        { id: "acme-3", text: "Mentored" },
      ],
    },
    { id: "globex", company: "Globex", title: "", location: "", dates: "", bullets: [{ id: "globex-1", text: "Built" }] },
  ];
  return resume;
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

function storeWithLinks(count: number) {
  const store = createResumeStore();
  const ids = Array.from({ length: count }, () => store.getState().addLink());
  return { store, ids };
}

function linkIds(resume: Resume): string[] {
  return resume.header.links.map((link) => link.id);
}

test("moveLink moves a link forward by index", () => {
  const { store, ids } = storeWithLinks(4);
  store.getState().moveLink(0, 2);
  assert.deepEqual(linkIds(store.getState().resume), [ids[1], ids[2], ids[0], ids[3]]);
});

test("moveLink moves a link backward by index", () => {
  const { store, ids } = storeWithLinks(4);
  store.getState().moveLink(3, 1);
  assert.deepEqual(linkIds(store.getState().resume), [ids[0], ids[3], ids[1], ids[2]]);
});

test("moveLink with out-of-range or equal indexes leaves the state unchanged", () => {
  const { store } = storeWithLinks(3);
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
    store.getState().moveLink(from, to);
  }
  assert.equal(store.getState(), before);
  assert.equal(notified, 0);
});

test("moveLink builds new arrays and leaves the previous state untouched", () => {
  const { store, ids } = storeWithLinks(3);
  const before = store.getState().resume;
  const beforeLinks = before.header.links;
  store.getState().moveLink(2, 0);
  const after = store.getState().resume;
  assert.notEqual(after, before);
  assert.notEqual(after.header, before.header);
  assert.notEqual(after.header.links, beforeLinks);
  assert.deepEqual(linkIds(before), ids);
  assert.equal(after.header.links[0], beforeLinks[2]);
  assert.equal(after.education, before.education);
});

test("moveSection moves a section forward by index", () => {
  const store = createResumeStore();
  store.getState().moveSection(0, 2);
  assert.deepEqual(store.getState().resume.settings.sectionOrder, ["education", "experience", "summary", "skills"]);
});

test("moveSection moves a section backward by index", () => {
  const store = createResumeStore();
  store.getState().moveSection(3, 2);
  assert.deepEqual(store.getState().resume.settings.sectionOrder, ["summary", "education", "skills", "experience"]);
});

test("moveSection with out-of-range or equal indexes leaves the state unchanged", () => {
  const store = createResumeStore();
  const before = store.getState();
  let notified = 0;
  store.subscribe(() => {
    notified += 1;
  });
  for (const [from, to] of [
    [1, 1],
    [-1, 0],
    [0, -1],
    [4, 0],
    [0, 4],
    [0.5, 1],
  ]) {
    store.getState().moveSection(from, to);
  }
  assert.equal(store.getState(), before);
  assert.equal(notified, 0);
});

test("moveSection builds new objects and leaves the previous state untouched", () => {
  const store = createResumeStore();
  const before = store.getState().resume;
  const beforeOrder = before.settings.sectionOrder;
  store.getState().moveSection(3, 0);
  const after = store.getState().resume;
  assert.notEqual(after.settings, before.settings);
  assert.notEqual(after.settings.sectionOrder, beforeOrder);
  assert.deepEqual(beforeOrder, ["summary", "education", "experience", "skills"]);
  assert.equal(after.settings.template, before.settings.template);
  assert.equal(after.skills, before.skills);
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

test("addSkill appends a blank skill with a fresh id to the given category and returns it", () => {
  const store = createResumeStore({ initialResume: resumeWithSkills() });
  const first = store.getState().addSkill("tools");
  const second = store.getState().addSkill("tools");
  const [languages, tools] = store.getState().resume.skills.items;
  assert.deepEqual(tools.items, [
    { id: "tools-git", text: "Git" },
    { id: first, text: "" },
    { id: second, text: "" },
  ]);
  assert.deepEqual(languages, resumeWithSkills().skills.items[0]);
  assert.notEqual(first, second);
  assert.equal(ResumeSchema.safeParse(store.getState().resume).success, true);
});

test("updateSkill sets the text of the skill with the given id in the given category only", () => {
  const store = createResumeStore({ initialResume: resumeWithSkills() });
  store.getState().updateSkill("languages", "languages-go", "Rust");
  assert.deepEqual(store.getState().resume.skills.items, [
    {
      id: "languages",
      label: "Languages",
      items: [
        { id: "languages-ts", text: "TypeScript" },
        { id: "languages-go", text: "Rust" },
      ],
    },
    resumeWithSkills().skills.items[1],
  ]);
});

test("removeSkill removes only the skill with the given id from the given category", () => {
  const store = createResumeStore({ initialResume: resumeWithSkills() });
  store.getState().removeSkill("languages", "languages-ts");
  assert.deepEqual(store.getState().resume.skills.items, [
    { id: "languages", label: "Languages", items: [{ id: "languages-go", text: "Go" }] },
    resumeWithSkills().skills.items[1],
  ]);
});

test("moveSkill moves a skill by index within the given category only", () => {
  const resume = resumeWithSkills();
  resume.skills.items[0].items.push({ id: "languages-rs", text: "Rust" });
  const store = createResumeStore({ initialResume: resume });
  store.getState().moveSkill("languages", 2, 0);
  const [languages, tools] = store.getState().resume.skills.items;
  assert.deepEqual(
    languages.items.map((skill) => skill.id),
    ["languages-rs", "languages-ts", "languages-go"],
  );
  assert.deepEqual(tools, resumeWithSkills().skills.items[1]);
  store.getState().moveSkill("languages", 0, 1);
  assert.deepEqual(
    store.getState().resume.skills.items[0].items.map((skill) => skill.id),
    ["languages-ts", "languages-rs", "languages-go"],
  );
});

test("skill actions with an unknown category or skill id leave the state unchanged", () => {
  const store = createResumeStore({ initialResume: resumeWithSkills() });
  const before = store.getState();
  let notified = 0;
  store.subscribe(() => {
    notified += 1;
  });
  assert.equal(store.getState().addSkill("missing"), undefined);
  store.getState().updateSkill("missing", "languages-go", "Rust");
  store.getState().updateSkill("languages", "missing", "Rust");
  store.getState().updateSkill("tools", "languages-go", "Rust");
  store.getState().removeSkill("missing", "languages-go");
  store.getState().removeSkill("languages", "missing");
  store.getState().removeSkill("tools", "languages-go");
  store.getState().moveSkill("missing", 0, 1);
  for (const [from, to] of [
    [1, 1],
    [-1, 0],
    [0, -1],
    [2, 0],
    [0, 2],
    [0.5, 1],
  ]) {
    store.getState().moveSkill("languages", from, to);
  }
  assert.equal(store.getState(), before);
  assert.equal(notified, 0);
});

test("addItem gives each new experience entry one empty bullet with its own id", () => {
  const store = createResumeStore();
  store.getState().addItem("experience");
  store.getState().addItem("experience");
  const [first, second] = store.getState().resume.experience.items;
  assert.equal(first.bullets.length, 1);
  assert.equal(second.bullets.length, 1);
  assert.equal(first.bullets[0].text, "");
  assert.equal(second.bullets[0].text, "");
  assert.notEqual(first.bullets[0].id, second.bullets[0].id);
  assert.notEqual(first.bullets[0].id, first.id);
  assert.equal(ResumeSchema.safeParse(store.getState().resume).success, true);
});

test("addBullet inserts a blank bullet right after the given bullet and returns its id", () => {
  const store = createResumeStore({ initialResume: resumeWithExperience() });
  const id = store.getState().addBullet("acme", "acme-2");
  const [acme, globex] = store.getState().resume.experience.items;
  assert.deepEqual(acme.bullets, [
    { id: "acme-1", text: "Shipped" },
    { id: "acme-2", text: "Led" },
    { id, text: "" },
    { id: "acme-3", text: "Mentored" },
  ]);
  assert.deepEqual(globex, resumeWithExperience().experience.items[1]);
  assert.equal(ResumeSchema.safeParse(store.getState().resume).success, true);
});

test("addBullet appends a blank bullet with a fresh id when no bullet or an unknown one is given", () => {
  const store = createResumeStore({ initialResume: resumeWithExperience() });
  const first = store.getState().addBullet("globex");
  const second = store.getState().addBullet("globex", "missing");
  assert.deepEqual(store.getState().resume.experience.items[1].bullets, [
    { id: "globex-1", text: "Built" },
    { id: first, text: "" },
    { id: second, text: "" },
  ]);
  assert.notEqual(first, second);
});

test("updateBullet sets the text of the bullet with the given id in the given entry only", () => {
  const store = createResumeStore({ initialResume: resumeWithExperience() });
  store.getState().updateBullet("acme", "acme-2", "Managed");
  const [acme, globex] = store.getState().resume.experience.items;
  assert.deepEqual(acme.bullets, [
    { id: "acme-1", text: "Shipped" },
    { id: "acme-2", text: "Managed" },
    { id: "acme-3", text: "Mentored" },
  ]);
  assert.deepEqual(globex, resumeWithExperience().experience.items[1]);
});

test("removeBullet removes only the bullet with the given id from the given entry", () => {
  const store = createResumeStore({ initialResume: resumeWithExperience() });
  store.getState().removeBullet("acme", "acme-1");
  const [acme, globex] = store.getState().resume.experience.items;
  assert.deepEqual(acme.bullets, [
    { id: "acme-2", text: "Led" },
    { id: "acme-3", text: "Mentored" },
  ]);
  assert.deepEqual(globex, resumeWithExperience().experience.items[1]);
});

test("moveBullet moves a bullet by index within the given entry only", () => {
  const store = createResumeStore({ initialResume: resumeWithExperience() });
  store.getState().moveBullet("acme", 2, 0);
  const [acme, globex] = store.getState().resume.experience.items;
  assert.deepEqual(
    acme.bullets.map((bullet) => bullet.id),
    ["acme-3", "acme-1", "acme-2"],
  );
  assert.deepEqual(globex, resumeWithExperience().experience.items[1]);
  store.getState().moveBullet("acme", 0, 1);
  assert.deepEqual(
    store.getState().resume.experience.items[0].bullets.map((bullet) => bullet.id),
    ["acme-1", "acme-3", "acme-2"],
  );
});

test("bullet actions with an unknown entry or bullet id leave the state unchanged", () => {
  const store = createResumeStore({ initialResume: resumeWithExperience() });
  const before = store.getState();
  let notified = 0;
  store.subscribe(() => {
    notified += 1;
  });
  assert.equal(store.getState().addBullet("missing"), undefined);
  assert.equal(store.getState().addBullet("missing", "acme-1"), undefined);
  store.getState().updateBullet("missing", "acme-1", "Changed");
  store.getState().updateBullet("acme", "missing", "Changed");
  store.getState().updateBullet("globex", "acme-1", "Changed");
  store.getState().removeBullet("missing", "acme-1");
  store.getState().removeBullet("acme", "missing");
  store.getState().removeBullet("globex", "acme-1");
  store.getState().moveBullet("missing", 0, 1);
  for (const [from, to] of [
    [1, 1],
    [-1, 0],
    [0, -1],
    [3, 0],
    [0, 3],
    [0.5, 1],
  ]) {
    store.getState().moveBullet("acme", from, to);
  }
  assert.equal(store.getState(), before);
  assert.equal(notified, 0);
});

test("bullet actions do not mutate the previous resume", () => {
  const store = createResumeStore({ initialResume: resumeWithExperience() });
  const before = store.getState().resume;
  const snapshot = structuredClone(before);
  const added = store.getState().addBullet("acme", "acme-1");
  assert.ok(added, "addBullet returned no id for an existing entry");
  store.getState().updateBullet("acme", added, "New");
  store.getState().updateBullet("acme", "acme-2", "Changed");
  store.getState().removeBullet("acme", "acme-3");
  store.getState().moveBullet("acme", 1, 0);
  assert.deepEqual(before, snapshot);
  assert.equal(store.getState().resume.experience.items[1], before.experience.items[1], "an untouched entry was copied");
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

test("skill actions do not mutate the previous resume", () => {
  const store = createResumeStore({ initialResume: resumeWithSkills() });
  const before = store.getState().resume;
  const snapshot = structuredClone(before);
  const added = store.getState().addSkill("languages");
  assert.ok(added, "addSkill returned no id for an existing category");
  store.getState().updateSkill("languages", added, "Rust");
  store.getState().updateSkill("languages", "languages-go", "Zig");
  store.getState().removeSkill("languages", "languages-ts");
  store.getState().moveSkill("languages", 1, 0);
  assert.deepEqual(before, snapshot);
  assert.equal(store.getState().resume.skills.items[1], before.skills.items[1], "an untouched category was copied");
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
