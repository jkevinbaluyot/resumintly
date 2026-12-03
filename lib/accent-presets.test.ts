import { test } from "node:test";
import assert from "node:assert/strict";
import { ACCENT_PRESETS } from "./accent-presets.ts";

test("the accent presets are the ticket's five colours, in the design's order", () => {
  assert.deepEqual(ACCENT_PRESETS, [
    { name: "Black", hex: "#000000" },
    { name: "Navy", hex: "#1F3A5F" },
    { name: "Burgundy", hex: "#800020" },
    { name: "Forest", hex: "#1E5631" },
    { name: "Slate", hex: "#475569" },
  ]);
});
