import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// The sections below the hero share its tokens, so none of them may bring a colour of its own.
const sectionFiles = [
  "landing-sections.tsx",
  "landing-harvard-section.tsx",
  "landing-privacy-section.tsx",
  "landing-faq.tsx",
];

for (const file of sectionFiles) {
  test(`${file} takes its colours from the theme tokens`, () => {
    const source = readFileSync(join(import.meta.dirname, file), "utf8");
    assert.doesNotMatch(source, /#[0-9a-f]{3,8}\b/i, `${file} has a hex colour`);
    assert.doesNotMatch(source, /\b(?:rgba?|hsla?|hwb|oklch|oklab|lch|lab|color)\(/i, `${file} has an arbitrary colour value`);
    assert.doesNotMatch(source, /\bstyle=/, `${file} has an inline style`);
  });
}
