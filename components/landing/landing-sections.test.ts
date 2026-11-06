import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// The sections below the hero share its tokens, so none of them may bring a colour of its own.
const sectionFiles = [
  "landing-sections.tsx",
  "landing-harvard-section.tsx",
  "landing-harvard-sample.tsx",
  "landing-privacy-section.tsx",
  "landing-faq.tsx",
];

const globalsCss = readFileSync(join(import.meta.dirname, "../../app/globals.css"), "utf8");
const namesIn = (pattern: RegExp) => new Set([...globalsCss.matchAll(pattern)].map(([, name]) => name));
const colourTokens = namesIn(/^\s*--color-([\w-]+):/gm);
const textSizeTokens = namesIn(/^\s*--text-([\w-]+):/gm);
const customUtilities = namesIn(/^@utility ([\w-]+)/gm);

// What each colour utility's prefix also takes that isn't a colour. Any other value has to be a token.
const nonColourValues: Record<string, RegExp> = {
  text: /^(?:xs|sm|base|lg|xl|\d+xl|left|center|right|justify|start|end|wrap|nowrap|balance|pretty|ellipsis|clip)$/,
  bg: /^(?:auto|cover|contain|center|top|bottom|left|right|fixed|local|scroll|none|(?:no-)?repeat(?:-\w+)?|(?:top|bottom)-(?:left|right)|(?:clip|origin|blend|linear|radial|conic)(?:-.+)?)$/,
  border: /^(?:\d+|solid|dashed|dotted|double|hidden|none|collapse|separate|spacing-.+)$/,
  divide: /^(?:(?:x|y)(?:-\d+|-reverse)?|solid|dashed|dotted|double|hidden|none)$/,
  outline: /^(?:\d+|solid|dashed|dotted|double|hidden|none|offset-.+)$/,
  ring: /^(?:\d+|inset)$/,
  "ring-offset": /^\d+$/,
  "inset-ring": /^\d+$/,
  shadow: /^(?:2xs|xs|sm|md|lg|xl|2xl|none)$/,
  "inset-shadow": /^(?:2xs|xs|sm|none)$/,
  "drop-shadow": /^(?:xs|sm|md|lg|xl|2xl|none)$/,
  "text-shadow": /^(?:2xs|xs|sm|md|lg|none)$/,
  accent: /^auto$/,
  caret: /^auto$/,
  fill: /^none$/,
  stroke: /^(?:none|\d+)$/,
  decoration: /^(?:\d+|auto|from-font|solid|dashed|dotted|double|wavy)$/,
  from: /^\d+%$/,
  via: /^\d+%$/,
  to: /^\d+%$/,
};

// Longest prefixes first, so text-shadow-lg isn't read as text with the value shadow-lg.
const colourUtility =
  /^(text-shadow|text|bg|border(?:-(?:x|y|t|r|b|l|s|e|bs|be))?|divide|outline|ring-offset|ring|inset-ring|inset-shadow|shadow|drop-shadow|accent|caret|fill|stroke|decoration|from|via|to)(?:-(.+))?$/;
const arbitraryLength = /^\[(?:length:)?[\d.]+(?:px|rem|em|%|mm|pt)?\]$/;
const arbitraryColourProperty = /^\[[\w-]*(?:color|background|border|outline|fill|stroke|shadow|caret)[\w-]*:/;

// The utility without its variants, important marker or modifier: hover:bg-accent/50 is bg-accent.
const utilityOf = (className: string) => {
  let depth = 0;
  let start = 0;
  [...className].forEach((character, index) => {
    if ("[(".includes(character)) depth += 1;
    if ("])".includes(character)) depth -= 1;
    if (character === ":" && depth === 0) start = index + 1;
  });
  return className
    .slice(start)
    .replace(/^!|!$/g, "")
    .replace(/\/[^/\])]+$/, "");
};

const usesOwnColour = (className: string) => {
  const utility = utilityOf(className);
  if (arbitraryColourProperty.test(utility)) return true;
  if (customUtilities.has(utility)) return false;
  const match = utility.match(colourUtility);
  if (!match) return false;
  const [, prefix, value] = match;
  if (value === undefined) return false;
  if (value.startsWith("[") || value.startsWith("(")) return !arbitraryLength.test(value);
  if (colourTokens.has(value)) return false;
  if (prefix === "text" && textSizeTokens.has(value)) return false;
  // border-t-2 and border-2 take the same values.
  return !nonColourValues[prefix.startsWith("border") ? "border" : prefix].test(value);
};

test("usesOwnColour rejects palette colours and arbitrary values, wherever they're applied", () => {
  for (const className of [
    "text-red-500",
    "bg-black",
    "text-[red]",
    "outline-white",
    "border-t-red-500",
    "hover:bg-white/50",
    "[&>p]:text-red-500",
    "!text-white",
    "text-[#fff]",
    "bg-[var(--brand)]",
    "text-(--brand)",
    "[color:red]",
    "shadow-red-500",
    "ring-offset-black",
    "text-shadow-red-500",
    "decoration-pink-300",
    "marker:text-[red]",
  ]) {
    assert.equal(usesOwnColour(className), true, `${className} should count as its own colour`);
  }
});

test("usesOwnColour accepts the theme's tokens and the utilities that aren't colours", () => {
  for (const className of [
    "text-accent",
    "bg-surface",
    "border-border",
    "hover:text-accent-strong",
    "marker:text-accent",
    "focus-visible:outline-accent",
    "bg-accent/50",
    "text-sm",
    "text-3xl",
    "sm:text-4xl",
    "text-center",
    "text-dialog-body",
    "text-[14px]",
    "border",
    "border-b",
    "border-t-2",
    "border-dashed",
    "outline-1",
    "outline-none",
    "outline-offset-2",
    "bg-dot-grid",
    "bg-cover",
    "ring-2",
    "shadow",
    "shadow-md",
    "font-display",
    "min-h-[calc(100svh-12rem)]",
    "transition-colors",
    "underline",
    "justify-center",
    "top-0",
  ]) {
    assert.equal(usesOwnColour(className), false, `${className} should not count as its own colour`);
  }
});

for (const file of sectionFiles) {
  test(`${file} takes its colours from the theme tokens`, () => {
    const source = readFileSync(join(import.meta.dirname, file), "utf8");
    assert.doesNotMatch(source, /#[0-9a-f]{3,8}\b/i, `${file} has a hex colour`);
    assert.doesNotMatch(source, /\b(?:rgba?|hsla?|hwb|oklch|oklab|lch|lab|color)\(/i, `${file} has an arbitrary colour value`);
    assert.doesNotMatch(source, /\bstyle=/, `${file} has an inline style`);
    assert.doesNotMatch(source, /\bclassName=\{/, `${file} builds a class name this test can't read`);

    const classNames = [...source.matchAll(/\bclassName="([^"]*)"/g)].flatMap(([, classes]) => classes.split(/\s+/));
    assert.ok(classNames.length > 0, `${file} has no class names to check`);
    assert.deepEqual(classNames.filter(usesOwnColour), [], `${file} has colours that aren't theme tokens`);
  });
}
