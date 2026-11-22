import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_IMPORT_BYTES, readResumeFile } from "./resume-import.ts";
import { createExampleResume } from "./example-resume.ts";
import { createEmptyResume } from "./resume-schema.ts";

// A file that records whether its content was read.
function spyFile(content: string): { file: File; reads: () => number } {
  const file = new File([content], "r.json");
  let reads = 0;
  const text = file.text.bind(file);
  file.text = () => {
    reads += 1;
    return text();
  };
  return { file, reads: () => reads };
}

test("a file over 1 MB is rejected with an error naming the limit", async () => {
  const result = await readResumeFile(new File(["x".repeat(MAX_IMPORT_BYTES + 1)], "r.json"));
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.error, /1 MB/);
});

test("a file over 1 MB is rejected before its content is read", async () => {
  const { file, reads } = spyFile(JSON.stringify(createEmptyResume()) + " ".repeat(MAX_IMPORT_BYTES));
  const result = await readResumeFile(file);
  assert.equal(result.ok, false);
  assert.equal(reads(), 0);
});

const notJsonCases: [string, BlobPart][] = [
  ["plain text", "Jane Doe, software engineer"],
  ["truncated JSON", JSON.stringify(createEmptyResume()).slice(0, 40)],
  ["an empty file", ""],
  ["binary bytes", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xff, 0xfe])],
];

for (const [name, content] of notJsonCases) {
  test(`${name} is rejected with a friendly not-JSON error`, async () => {
    const result = await readResumeFile(new File([content], "r.json"));
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, /isn't valid JSON/);
  });
}

test("a file of exactly 1 MB is not rejected for its size", async () => {
  const json = JSON.stringify(createEmptyResume());
  const { file, reads } = spyFile(json + " ".repeat(MAX_IMPORT_BYTES - json.length));
  assert.equal(file.size, MAX_IMPORT_BYTES);
  const result = await readResumeFile(file);
  assert.equal(reads(), 1);
  assert.equal(result.ok, true);
});

const newerVersionCases: [string, unknown][] = [
  ["version 3 of an otherwise valid file", { ...createEmptyResume(), schemaVersion: 3 }],
  ["version 99 of an otherwise valid file", { ...createEmptyResume(), schemaVersion: 99 }],
  ["version 3 with an unknown shape", { schemaVersion: 3, anything: "else" }],
];

for (const [name, content] of newerVersionCases) {
  test(`${name} is rejected as from a newer version`, async () => {
    const result = await readResumeFile(new File([JSON.stringify(content)], "r.json"));
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, /newer version/);
  });
}

const wrongShapeCases: [string, unknown][] = [
  ["a missing schemaVersion", { ...createEmptyResume(), schemaVersion: undefined }],
  ["a string schemaVersion", { ...createEmptyResume(), schemaVersion: "3" }],
  ["a fractional schemaVersion", { ...createEmptyResume(), schemaVersion: 1.5 }],
  ["a top-level array", [createEmptyResume()]],
  ["a top-level null", null],
  ["a top-level number", 2],
];

for (const [name, content] of wrongShapeCases) {
  test(`${name} is rejected as not a resume`, async () => {
    const result = await readResumeFile(new File([JSON.stringify(content)], "r.json"));
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, /isn't a resume/);
  });
}

test("an exported version 1 resume still imports", async () => {
  const resume = createExampleResume();
  const result = await readResumeFile(new File([JSON.stringify(resume, null, 2)], "r.json"));
  assert.equal(result.ok, true);
  if (result.ok) assert.deepEqual(result.resume, resume);
});

type Edit = [path: (string | number)[], value: unknown];

// Imports the example resume after `edits` have broken a copy of it. A value of
// undefined drops the field from the file.
async function importBroken(...edits: Edit[]): Promise<string> {
  const copy: unknown = JSON.parse(JSON.stringify(createExampleResume()));
  for (const [path, value] of edits) {
    let target: unknown = copy;
    for (const key of path.slice(0, -1)) target = Reflect.get(target as object, key);
    Reflect.set(target as object, path[path.length - 1], value);
  }
  const result = await readResumeFile(new File([JSON.stringify(copy)], "r.json"));
  assert.equal(result.ok, false);
  return result.ok ? "" : result.error;
}

test("a missing field is reported by its location in plain words", async () => {
  const error = await importBroken([["header", "fullName"], undefined]);
  assert.equal(error, "This file isn't a valid resume: header › full name is missing.");
});

test("a field of the wrong type says what it should be", async () => {
  assert.equal(
    await importBroken([["header", "email"], 42]),
    "This file isn't a valid resume: header › email should be text.",
  );
  assert.match(await importBroken([["skills", "items"], "x"]), /skills › items should be a list\./);
  assert.match(await importBroken([["summary", "visible"], "yes"]), /summary › visible should be true or false\./);
});

test("an array item is shown with a 1-based position", async () => {
  const error = await importBroken([["experience", "items", 1, "title"], 7]);
  assert.equal(error, "This file isn't a valid resume: experience › items › item 2 › title should be text.");
});

test("a value the app doesn't know is reported in plain words", async () => {
  const error = await importBroken([["references", "mode"], "sometimes"]);
  assert.equal(error, "This file isn't a valid resume: references › mode has a value this app doesn't know.");
});

test("the schema's own message is kept for a bad accent color, without naming the field twice", async () => {
  const error = await importBroken([["settings", "accentColor"], "red"]);
  assert.equal(error, "This file isn't a valid resume: settings: Accent color must be a hex color like #1A2B3C.");
});

test("the schema's own message is kept for a bad section order, without naming the field twice", async () => {
  const error = await importBroken([["settings", "sectionOrder"], ["summary"]]);
  assert.match(error, /^This file isn't a valid resume: settings: Section order must list each of /);
  assert.doesNotMatch(error, /section order:/);
});

test("an unsafe link URL is reported with the schema's message and the link's position", async () => {
  const error = await importBroken([["header", "links"], [{ id: "a", url: "javascript:alert(1)" }]]);
  assert.equal(
    error,
    "This file isn't a valid resume: header › links › item 1: Link must be a web address (https://…) or a mailto: link.",
  );
});

test("a missing or bad item id reports the item as damaged, without naming the id", async () => {
  assert.equal(
    await importBroken([["experience", "items", 1, "id"], undefined]),
    "This file isn't a valid resume: experience › items › item 2 is damaged.",
  );
  assert.equal(
    await importBroken([["header", "links"], [{ id: 7, url: "https://example.com" }]]),
    "This file isn't a valid resume: header › links › item 1 is damaged.",
  );
});

test("only the first problem is reported when there are two", async () => {
  const error = await importBroken([["header", "fullName"], undefined], [["skills", "items"], "x"]);
  assert.match(error, /header › full name/);
  assert.doesNotMatch(error, /skills/);
});

test("error messages never show Zod jargon", async () => {
  const errors = [
    await importBroken([["header"], undefined]),
    await importBroken([["header", "email"], 42]),
    await importBroken([["references", "mode"], "x"]),
  ];
  for (const error of errors) assert.doesNotMatch(error, /Invalid input|expected|received|\[|\{/);
});

test("a version 1 file imports as version 2, its string bullets and skills given ids", async () => {
  const example = createExampleResume();
  const versionOne = {
    ...example,
    schemaVersion: 1,
    experience: {
      ...example.experience,
      items: example.experience.items.map((job) => ({ ...job, bullets: job.bullets.map(({ text }) => text) })),
    },
    skills: {
      ...example.skills,
      items: example.skills.items.map((category) => ({ ...category, items: category.items.map(({ text }) => text) })),
    },
  };
  const result = await readResumeFile(new File([JSON.stringify(versionOne)], "r.json"));
  assert.ok(result.ok, "the version 1 file was rejected");
  assert.equal(result.resume.schemaVersion, 2);
  assert.deepEqual(
    result.resume.skills.items.map((category) => category.items.map(({ text }) => text)),
    versionOne.skills.items.map((category) => category.items),
  );
  assert.deepEqual(
    result.resume.experience.items.map((job) => job.bullets.map(({ text }) => text)),
    versionOne.experience.items.map((job) => job.bullets),
  );
});
