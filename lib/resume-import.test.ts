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
  ["version 2 of an otherwise valid file", { ...createEmptyResume(), schemaVersion: 2 }],
  ["version 99 of an otherwise valid file", { ...createEmptyResume(), schemaVersion: 99 }],
  ["version 2 with an unknown shape", { schemaVersion: 2, anything: "else" }],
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
  ["a string schemaVersion", { ...createEmptyResume(), schemaVersion: "2" }],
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
