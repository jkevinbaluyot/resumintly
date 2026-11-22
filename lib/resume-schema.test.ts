import { test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { ResumeSchema, createEmptyResume, createId, isSafeLinkUrl, migrateResume } from "./resume-schema.ts";
import type { Resume } from "./resume-schema.ts";

// The draft data model from the spec, written out by hand only to check the
// inferred type against it. App code must use the exported `Resume` type.
type DraftResume = {
  schemaVersion: 2;
  settings: {
    template: "harvard";
    accentColor: string;
    sectionOrder: ("summary" | "education" | "experience" | "skills")[];
  };
  header: {
    fullName: string;
    email: string;
    phone: string;
    location: string;
    links: { id: string; label?: string; url: string }[];
  };
  summary: { visible: boolean; text: string };
  education: {
    visible: boolean;
    items: { id: string; school: string; location: string; degree: string; dates: string }[];
  };
  experience: {
    visible: boolean;
    items: {
      id: string;
      company: string;
      title: string;
      location: string;
      dates: string;
      bullets: { id: string; text: string }[];
    }[];
  };
  skills: { visible: boolean; items: { id: string; label: string; items: { id: string; text: string }[] }[] };
  references: {
    visible: boolean;
    mode: "full" | "onRequest";
    items: {
      id: string;
      name: string;
      title: string;
      company: string;
      email: string;
      phone: string;
    }[];
  };
};

type Equals<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

// Fails `tsc --noEmit` if the inferred type drifts from the draft model.
const resumeMatchesDraft: Equals<Resume, DraftResume> = true;

const validResume: Resume = {
  schemaVersion: 2,
  settings: {
    template: "harvard",
    accentColor: "#1a2B3c",
    sectionOrder: ["experience", "education", "skills", "summary"],
  },
  header: {
    fullName: "Ada Lovelace",
    email: "ada@example.com",
    phone: "+44 20 0000 0000",
    location: "London, UK",
    links: [
      { id: "link-1", label: "Website", url: "https://example.com" },
      { id: "link-2", url: "github.com/ada" },
    ],
  },
  summary: { visible: true, text: "Mathematician and writer." },
  education: {
    visible: true,
    items: [
      {
        id: "edu-1",
        school: "University of London",
        location: "London, UK",
        degree: "Mathematics",
        dates: "1832 - 1835",
      },
    ],
  },
  experience: {
    visible: true,
    items: [
      {
        id: "exp-1",
        company: "Analytical Engine Project",
        title: "Analyst",
        location: "",
        dates: "1842 - 1843",
        bullets: [
          { id: "bullet-1-1", text: "Wrote the first published algorithm." },
          { id: "bullet-1-2", text: "" },
        ],
      },
    ],
  },
  skills: {
    visible: false,
    items: [
      {
        id: "skill-1",
        label: "Languages",
        items: [
          { id: "skill-1-1", text: "English" },
          { id: "skill-1-2", text: "French" },
        ],
      },
    ],
  },
  references: {
    visible: true,
    mode: "onRequest",
    items: [
      {
        id: "ref-1",
        name: "Charles Babbage",
        title: "Professor",
        company: "University of Cambridge",
        email: "",
        phone: "",
      },
    ],
  },
};

test("the inferred Resume type matches the draft model", () => {
  assert.equal(resumeMatchesDraft, true);
});

test("a valid resume parses", () => {
  const result = ResumeSchema.safeParse(validResume);
  assert.equal(result.success, true);
});

test("parsing a valid resume returns the same data", () => {
  const parsed = ResumeSchema.parse(structuredClone(validResume));
  assert.deepEqual(parsed, validResume);
});

test("a resume without settings.template defaults to harvard", () => {
  const input: Record<string, unknown> = { ...validResume.settings };
  delete input.template;
  const parsed = ResumeSchema.parse({ ...validResume, settings: input });
  assert.equal(parsed.settings.template, "harvard");
});

test("an unknown settings.template fails at that path", () => {
  const result = ResumeSchema.safeParse({
    ...validResume,
    settings: { ...validResume.settings, template: "modern" },
  });
  assert.equal(result.success, false);
  assert.deepEqual(
    result.error?.issues.map((issue) => issue.path),
    [["settings", "template"]],
  );
});

test("a resume without settings.accentColor defaults to #000000", () => {
  const input: Record<string, unknown> = { ...validResume.settings };
  delete input.accentColor;
  const parsed = ResumeSchema.parse({ ...validResume, settings: input });
  assert.equal(parsed.settings.accentColor, "#000000");
});

for (const accentColor of ["#1F3A5F", "#1f3a5f"]) {
  test(`settings.accentColor accepts ${accentColor}`, () => {
    const parsed = ResumeSchema.parse({
      ...validResume,
      settings: { ...validResume.settings, accentColor },
    });
    assert.equal(parsed.settings.accentColor, accentColor);
  });
}

for (const accentColor of ["000000", "#FFF", "#12345G", "#1234567", "navy"]) {
  test(`settings.accentColor rejects ${JSON.stringify(accentColor)} with a readable message`, () => {
    const result = ResumeSchema.safeParse({
      ...validResume,
      settings: { ...validResume.settings, accentColor },
    });
    assert.equal(result.success, false);
    const issues = result.error?.issues ?? [];
    assert.deepEqual(
      issues.map((issue) => issue.path),
      [["settings", "accentColor"]],
    );
    assert.match(issues[0]?.message ?? "", /hex color like #/);
  });
}

for (const mode of ["full", "onRequest"] as const) {
  test(`references.mode accepts ${mode}`, () => {
    const parsed = ResumeSchema.parse({
      ...validResume,
      references: { ...validResume.references, mode },
    });
    assert.equal(parsed.references.mode, mode);
  });
}

test("references.items are kept when mode is onRequest", () => {
  const references = { ...validResume.references, mode: "onRequest" };
  const parsed = ResumeSchema.parse({ ...validResume, references });
  assert.deepEqual(parsed.references.items, validResume.references.items);
});

for (const mode of ["onrequest", "hidden", ""]) {
  test(`references.mode rejects ${JSON.stringify(mode)}`, () => {
    const result = ResumeSchema.safeParse({
      ...validResume,
      references: { ...validResume.references, mode },
    });
    assert.equal(result.success, false);
    assert.deepEqual(
      result.error?.issues.map((issue) => issue.path),
      [["references", "mode"]],
    );
  });
}

test("a resume without references.mode fails at that path", () => {
  const references: Record<string, unknown> = { ...validResume.references };
  delete references.mode;
  const result = ResumeSchema.safeParse({ ...validResume, references });
  assert.equal(result.success, false);
  assert.deepEqual(
    result.error?.issues.map((issue) => issue.path),
    [["references", "mode"]],
  );
});

// Returns a deep copy of `value` with the field at `path` removed.
function withoutField(value: unknown, path: (string | number)[]): unknown {
  const copy: unknown = structuredClone(value);
  let target: unknown = copy;
  for (const key of path.slice(0, -1)) {
    assert.ok(typeof target === "object" && target !== null);
    target = (target as Record<string | number, unknown>)[key];
  }
  assert.ok(typeof target === "object" && target !== null);
  delete (target as Record<string | number, unknown>)[path[path.length - 1] ?? ""];
  return copy;
}

function failurePaths(input: unknown): PropertyKey[][] {
  const result = ResumeSchema.safeParse(input);
  assert.equal(result.success, false);
  return result.error?.issues.map((issue) => issue.path) ?? [];
}

function prettyError(input: unknown): string {
  const result = ResumeSchema.safeParse(input);
  assert.equal(result.success, false);
  return result.error ? z.prettifyError(result.error) : "";
}

for (const schemaVersion of [1, 3, 0, "2"]) {
  test(`schemaVersion ${JSON.stringify(schemaVersion)} fails at schemaVersion`, () => {
    assert.deepEqual(failurePaths({ ...validResume, schemaVersion }), [["schemaVersion"]]);
  });
}

for (const url of [
  "https://example.com",
  "HTTP://example.com",
  "mailto:ada@example.com",
  "github.com/ada",
  "//example.com",
  "",
]) {
  test(`header link url accepts ${JSON.stringify(url)}`, () => {
    assert.equal(isSafeLinkUrl(url), true);
    const links = [{ id: "link-1", url }];
    const input = { ...validResume, header: { ...validResume.header, links } };
    assert.equal(ResumeSchema.safeParse(input).success, true);
  });
}

for (const url of [
  "javascript:alert(1)",
  "JavaScript:alert(1)",
  " javascript:alert(1)",
  "\u0001javascript:alert(1)",
  "java\tscript:alert(1)",
  "java\nscript:alert(1)",
  "data:text/html,<script>alert(1)</script>",
  "vbscript:msgbox(1)",
  "file:///etc/passwd",
]) {
  test(`header link url rejects ${JSON.stringify(url)} at that path`, () => {
    assert.equal(isSafeLinkUrl(url), false);
    const links = [{ id: "link-1", url }];
    const input = { ...validResume, header: { ...validResume.header, links } };
    assert.deepEqual(failurePaths(input), [["header", "links", 0, "url"]]);
    assert.match(prettyError(input), /web address/);
  });
}

test("a resume without schemaVersion fails at schemaVersion", () => {
  assert.deepEqual(failurePaths(withoutField(validResume, ["schemaVersion"])), [["schemaVersion"]]);
});

for (const path of [
  ["header", "fullName"],
  ["summary", "visible"],
  ["experience", "items", 0, "bullets"],
  ["skills", "items", 0, "label"],
]) {
  test(`a resume without ${path.join(".")} fails at that path`, () => {
    assert.deepEqual(failurePaths(withoutField(validResume, path)), [path]);
  });
}

test("a missing nested field is reported with a readable dotted path", () => {
  const input = withoutField(validResume, ["experience", "items", 0, "bullets"]);
  assert.match(prettyError(input), /at experience\.items\[0\]\.bullets/);
});

for (const unknownKey of ["references", "header"]) {
  test(`an unknown section key ${JSON.stringify(unknownKey)} in sectionOrder fails at its index`, () => {
    const sectionOrder = ["summary", "education", unknownKey, "skills"];
    const input = { ...validResume, settings: { ...validResume.settings, sectionOrder } };
    assert.deepEqual(failurePaths(input), [["settings", "sectionOrder", 2]]);
    assert.match(prettyError(input), /at settings\.sectionOrder\[2\]/);
  });
}

for (const [name, sectionOrder] of [
  ["a duplicate key", ["summary", "summary", "experience", "skills"]],
  ["a missing key", ["summary", "education", "experience"]],
] as const) {
  test(`sectionOrder with ${name} fails at settings.sectionOrder with a readable message`, () => {
    const input = { ...validResume, settings: { ...validResume.settings, sectionOrder } };
    assert.deepEqual(failurePaths(input), [["settings", "sectionOrder"]]);
    const message = prettyError(input);
    assert.match(message, /at settings\.sectionOrder$/m);
    assert.match(message, /each of summary, education, experience, skills exactly once/);
  });
}

test("createEmptyResume returns a resume that passes the schema unchanged", () => {
  const empty = createEmptyResume();
  assert.deepEqual(ResumeSchema.parse(structuredClone(empty)), empty);
});

test("createEmptyResume uses the default settings, visible sections and empty content", () => {
  assert.deepEqual(createEmptyResume(), {
    schemaVersion: 2,
    settings: {
      template: "harvard",
      accentColor: "#000000",
      sectionOrder: ["summary", "education", "experience", "skills"],
    },
    header: { fullName: "", email: "", phone: "", location: "", links: [] },
    summary: { visible: true, text: "" },
    education: { visible: true, items: [] },
    experience: { visible: true, items: [] },
    skills: { visible: true, items: [] },
    references: { visible: true, mode: "full", items: [] },
  });
});

test("createEmptyResume returns a fresh object each call", () => {
  const first = createEmptyResume();
  const second = createEmptyResume();
  assert.notEqual(first, second);
  assert.notEqual(first.settings.sectionOrder, second.settings.sectionOrder);
  assert.notEqual(first.header.links, second.header.links);
  assert.notEqual(first.education.items, second.education.items);
  assert.notEqual(first.experience.items, second.experience.items);
  assert.notEqual(first.skills.items, second.skills.items);
  assert.notEqual(first.references.items, second.references.items);

  first.settings.sectionOrder.reverse();
  first.header.links.push({ id: createId(), url: "https://example.com" });
  assert.deepEqual(createEmptyResume().settings.sectionOrder, [
    "summary",
    "education",
    "experience",
    "skills",
  ]);
  assert.deepEqual(createEmptyResume().header.links, []);
});

test("createId returns a non-empty string that differs between calls", () => {
  const first = createId();
  const second = createId();
  assert.equal(typeof first, "string");
  assert.ok(first.length > 0);
  assert.notEqual(first, second);
});

// `validResume` as version 1 saved it: each bullet and skill a plain string.
const versionOneResume = {
  ...validResume,
  schemaVersion: 1,
  experience: {
    ...validResume.experience,
    items: validResume.experience.items.map((job) => ({ ...job, bullets: job.bullets.map(({ text }) => text) })),
  },
  skills: {
    ...validResume.skills,
    items: validResume.skills.items.map((category) => ({ ...category, items: category.items.map(({ text }) => text) })),
  },
};

test("migrateResume returns a version 2 resume unchanged", () => {
  const resume = createEmptyResume();
  assert.equal(migrateResume(resume, 2), resume);
});

test("migrateResume turns version 1's string bullets and skills into ones with ids, keeping their text and order", () => {
  const migrated = ResumeSchema.parse(migrateResume(structuredClone(versionOneResume), 1));
  assert.equal(migrated.schemaVersion, 2);
  const [job] = migrated.experience.items;
  const [category] = migrated.skills.items;
  assert.deepEqual(
    job.bullets.map(({ text }) => text),
    ["Wrote the first published algorithm.", ""],
  );
  assert.deepEqual(
    category.items.map(({ text }) => text),
    ["English", "French"],
  );
  const ids = [...job.bullets, ...category.items].map(({ id }) => id);
  assert.equal(new Set(ids).size, 4, "two bullets or skills share an id");
  assert.ok(ids.every((id) => id.length > 0), "a bullet or skill has an empty id");
  assert.deepEqual(
    { ...migrated, experience: validResume.experience, skills: validResume.skills },
    validResume,
    "the upgrade changed more than the bullets and skills",
  );
});

test("migrateResume does not change the resume it is given", () => {
  const input = structuredClone(versionOneResume);
  migrateResume(input, 1);
  assert.deepEqual(input, versionOneResume);
});

for (const [name, change] of [
  ["no skills", { skills: undefined }],
  ["skills that are not a group of fields", { skills: "x" }],
  ["skill items that are not a list", { skills: { visible: true, items: "x" } }],
  ["a category that is not a group of fields", { skills: { visible: true, items: [5] } }],
  ["a skill that is neither text nor a skill", { skills: { visible: true, items: [{ id: "c", label: "", items: [5] }] } }],
  ["no experience", { experience: undefined }],
  ["experience items that are not a list", { experience: { visible: true, items: "x" } }],
  ["a job that is not a group of fields", { experience: { visible: true, items: [5] } }],
  ["bullets that are not a list", { experience: { visible: true, items: [{ ...validResume.experience.items[0], bullets: "x" }] } }],
  ["a bullet that is neither text nor a bullet", { experience: { visible: true, items: [{ ...validResume.experience.items[0], bullets: [5] }] } }],
] as const) {
  test(`migrateResume of a version 1 resume with ${name} leaves the shape for the schema to reject`, () => {
    const migrated = migrateResume({ ...versionOneResume, ...change }, 1);
    assert.equal(ResumeSchema.safeParse(migrated).success, false);
  });
}

test("migrateResume of version 1 data that is not an object returns it unchanged", () => {
  for (const data of [null, 5, "resume", [1]]) assert.deepEqual(migrateResume(data, 1), data);
});
