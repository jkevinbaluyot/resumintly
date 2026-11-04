import { test } from "node:test";
import assert from "node:assert/strict";
import { hasSameText } from "./has-same-text.ts";

test("text split across pages at a space or inside a word is the same text", () => {
  assert.ok(hasSameText("Ada Lovelace wrote notes", "Ada Love\nlace wrote\n notes"));
});

test("text missing only its typed non-breaking hyphens is not the same text", () => {
  assert.ok(!hasSameText("555‑123‑4567", "5551234567"));
});

test("missing text is not the same text", () => {
  assert.ok(!hasSameText("Ada Lovelace wrote notes", "Ada Lovelace"));
});

test("repeated text is not the same text", () => {
  assert.ok(!hasSameText("Ada Lovelace", "Ada Lovelace Lovelace"));
});
