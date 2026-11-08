import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_IMPORT_BYTES, readResumeFile } from "./resume-import.ts";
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

test("a file of exactly 1 MB is not rejected for its size", async () => {
  const json = JSON.stringify(createEmptyResume());
  const { file, reads } = spyFile(json + " ".repeat(MAX_IMPORT_BYTES - json.length));
  assert.equal(file.size, MAX_IMPORT_BYTES);
  const result = await readResumeFile(file);
  assert.equal(reads(), 1);
  assert.equal(result.ok, true);
});
