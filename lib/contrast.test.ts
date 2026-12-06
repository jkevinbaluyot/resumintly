import { test } from "node:test";
import assert from "node:assert/strict";
import { ACCENT_PRESETS } from "./accent-presets.ts";
import { contrastRatio } from "./contrast.ts";

test("contrastRatio gives the WCAG ratio of two hex colours, in either order", () => {
  assert.equal(contrastRatio("#000000", "#FFFFFF"), 21);
  assert.equal(contrastRatio("#ffffff", "#000000"), 21);
  assert.equal(contrastRatio("#ffffff", "#FFFFFF"), 1);
  assert.equal(contrastRatio("#767676", "#ffffff").toFixed(2), "4.54");
});

test("every accent preset passes 4.5:1 contrast against white", () => {
  for (const preset of ACCENT_PRESETS) {
    const ratio = contrastRatio(preset.hex, "#ffffff");
    assert.ok(ratio >= 4.5, `${preset.name} (${preset.hex}) has contrast ${ratio.toFixed(2)}:1`);
  }
});
