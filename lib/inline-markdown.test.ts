import { test } from "node:test";
import assert from "node:assert/strict";
import { parseInlineMarkdown, type InlineToken } from "./inline-markdown.ts";

const text = (value: string): InlineToken => ({ type: "text", text: value });
const strong = (...children: InlineToken[]): InlineToken => ({ type: "strong", children });
const em = (...children: InlineToken[]): InlineToken => ({ type: "em", children });

for (const [input, tokens] of [
  ["", []],
  ["plain text", [text("plain text")]],
  // Bold and italic
  ["**Led** a *team*", [strong(text("Led")), text(" a "), em(text("team"))]],
  ["**bold**", [strong(text("bold"))]],
  ["*italic*", [em(text("italic"))]],
  ["up **38%**, by *far*.", [text("up "), strong(text("38%")), text(", by "), em(text("far")), text(".")]],
  ["**two words** *and three words*", [strong(text("two words")), text(" "), em(text("and three words"))]],
  ["a*b*c", [text("a"), em(text("b")), text("c")]],
  // Markers must touch non-space text
  ["2 * 3 * 4", [text("2 * 3 * 4")]],
  ["2 ** 3 ** 4", [text("2 ** 3 ** 4")]],
  ["* spaced *", [text("* spaced *")]],
  ["** spaced **", [text("** spaced **")]],
  ["*spaced *", [text("*spaced *")]],
  ["**spaced **", [text("**spaced **")]],
  ["*** spaced ***", [text("*** spaced ***")]],
  ["*a * b*", [em(text("a * b"))]],
  // Nesting
  ["***x***", [strong(em(text("x")))]],
  ["a ***x*** b", [text("a "), strong(em(text("x"))), text(" b")]],
  ["**bold *both* bold**", [strong(text("bold "), em(text("both")), text(" bold"))]],
  ["*italic **both** italic*", [em(text("italic "), strong(text("both")), text(" italic"))]],
  ["**a *b***", [strong(text("a "), em(text("b")))]],
  ["*a **b***", [em(text("a "), strong(text("b")))]],
  ["***a* b**", [strong(em(text("a")), text(" b"))]],
  ["***a** b*", [em(strong(text("a")), text(" b"))]],
  // Longer runs are not markers
  ["****x****", [text("****x****")]],
  // Unclosed markers stay as typed
  ["**Led", [text("**Led")]],
  ["Led**", [text("Led**")]],
  ["*team", [text("*team")]],
  ["team*", [text("team*")]],
  ["***x", [text("***x")]],
  ["x***", [text("x***")]],
  // Markers of different sizes don't close each other
  ["**a*", [text("**a*")]],
  ["*a**", [text("*a**")]],
  // Markers with nothing to wrap
  ["*", [text("*")]],
  ["**", [text("**")]],
  ["***", [text("***")]],
  ["****", [text("****")]],
  ["* *", [text("* *")]],
  ["** **", [text("** **")]],
  // An unclosed marker inside a closed one
  ["**a *b**", [strong(text("a *b"))]],
  ["*a **b*", [em(text("a **b"))]],
  // The part of `***` that doesn't close
  ["***a*", [em(text("**a"))]],
  ["***a**", [strong(text("*a"))]],
  // A closed construct beside an unclosed one
  ["**a** *b", [strong(text("a")), text(" *b")]],
  ["*a* **b", [em(text("a")), text(" **b")]],
  ["**a *b* c", [text("**a "), em(text("b")), text(" c")]],
  ["*a **b** c", [text("*a "), strong(text("b")), text(" c")]],
  ["*a*b*", [em(text("a")), text("b*")]],
  ["**a**b**", [strong(text("a")), text("b**")]],
] as const) {
  test(`parseInlineMarkdown(${JSON.stringify(input)})`, () => {
    assert.deepEqual(parseInlineMarkdown(input), tokens);
  });
}
