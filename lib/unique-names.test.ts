import { test } from "node:test";
import assert from "node:assert/strict";
import { uniqueNames } from "./unique-names.ts";

test("distinct texts are their own names, trimmed", () => {
  assert.deepEqual(uniqueNames(["Languages", " Tools "], "category"), ["Languages", "Tools"]);
});

test("a blank text is named \"untitled\", its noun and its position, from 1", () => {
  assert.deepEqual(uniqueNames(["Git", "", "  "], "skill"), ["Git", "untitled skill 2", "untitled skill 3"]);
});

test("texts that match once trimmed and in any case add their position", () => {
  assert.deepEqual(uniqueNames(["Tools", "Languages", "tools ", "Tools"], "category"), [
    "Tools (category 1)",
    "Languages",
    "tools (category 3)",
    "Tools (category 4)",
  ]);
});

test("every name differs, whatever the texts", () => {
  const names = uniqueNames(["React", "", "react", " ", "React", "Vue"], "skill");
  assert.equal(new Set(names).size, names.length);
});

test("a text that matches a blank item's name adds its position too", () => {
  assert.deepEqual(uniqueNames(["Untitled skill 2", ""], "skill"), [
    "Untitled skill 2 (skill 1)",
    "untitled skill 2 (skill 2)",
  ]);
});

test("no texts give no names", () => {
  assert.deepEqual(uniqueNames([], "skill"), []);
});
