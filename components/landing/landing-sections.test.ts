import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// The sections below the hero share its tokens, so none of them may bring a colour of its own.
const sectionFiles = [
  "../content-card.tsx",
  "landing-primary-link.tsx",
  "landing-sections.tsx",
  "landing-harvard-section.tsx",
  "landing-privacy-section.tsx",
  "landing-faq.tsx",
];

const colourPrefix =
  "(?:text|bg|border(?:-[a-z]{1,2})?|divide|outline|ring(?:-offset)?|shadow|accent|caret|fill|stroke|decoration|from|via|to)";
const palette =
  "(?:white|black|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)";

const ownColours = [
  new RegExp(`\\b${colourPrefix}-${palette}\\b`),
  new RegExp(`\\b${colourPrefix}-[\\[(]`),
  /\[(?:color|background|border|outline|fill|stroke)[\w-]*:/,
  /#[0-9a-f]{3,8}\b/i,
  /\b(?:rgba?|hsla?|hwb|oklch|oklab|lch|lab|color)\(/i,
  /\bstyle=/,
];

const usesOwnColour = (source: string) => ownColours.some((pattern) => pattern.test(source));

test("usesOwnColour rejects palette colours, arbitrary values and inline styles", () => {
  for (const source of [
    'className="text-red-500"',
    "className='bg-black'",
    'hover:bg-white/50',
    "border-t-red-500",
    "marker:text-[red]",
    "bg-[var(--brand)]",
    "text-(--brand)",
    "[color:red]",
    "text-[#fff]",
    "oklch(50% 0.1 20)",
    "style={{ margin: 0 }}",
  ]) {
    assert.equal(usesOwnColour(source), true, `${source} should count as its own colour`);
  }
});

test("usesOwnColour accepts the theme's tokens and the utilities that aren't colours", () => {
  for (const source of [
    "text-accent",
    "bg-surface",
    "border-border",
    "hover:text-accent-strong",
    "[&_strong]:text-foreground",
    "text-3xl",
    "text-center",
    "border-t-2",
    "outline-1",
    "bg-dot-grid",
    "min-h-[calc(100svh-4rem)]",
  ]) {
    assert.equal(usesOwnColour(source), false, `${source} should not count as its own colour`);
  }
});

for (const file of sectionFiles) {
  test(`${file} takes its colours from the theme tokens`, () => {
    const source = readFileSync(join(import.meta.dirname, file), "utf8");
    assert.equal(usesOwnColour(source), false, `${file} has a colour that isn't a theme token`);
  });
}
