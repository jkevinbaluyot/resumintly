import { test } from "node:test";
import assert from "node:assert/strict";
import { hasSameText } from "./has-same-text.ts";

test("text split across pages at a space or inside a word is the same text", () => {
  assert.ok(hasSameText("Ada Lovelace wrote notes", "Ada Love‑lace wrote\n notes"));
});

test("missing text is not the same text", () => {
  assert.ok(!hasSameText("Ada Lovelace wrote notes", "Ada Lovelace"));
});

test("repeated text is not the same text", () => {
  assert.ok(!hasSameText("Ada Lovelace", "Ada Lovelace Lovelace"));
});
