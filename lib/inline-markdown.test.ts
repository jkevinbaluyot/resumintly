import { test } from "node:test";
import assert from "node:assert/strict";
import { parseInlineMarkdown, type InlineToken } from "./inline-markdown.ts";

const text = (value: string): InlineToken => ({ type: "text", text: value });
const strong = (...children: InlineToken[]): InlineToken => ({ type: "strong", children });
const em = (...children: InlineToken[]): InlineToken => ({ type: "em", children });
const link = (href: string, ...children: InlineToken[]): InlineToken => ({ type: "link", href, children });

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
  // Escapes show the marker as typed
  ["5\\*3 and 4\\*2", [text("5*3 and 4*2")]],
  ["\\*\\*a\\*\\*", [text("**a**")]],
  ["\\[x\\](https://a.com)", [text("[x](https://a.com)")]],
  ["\\[", [text("[")]],
  ["\\]", [text("]")]],
  ["\\\\", [text("\\")]],
  ["C:\\Users", [text("C:\\Users")]],
  ["\\n \\( \\) \\a \\", [text("\\n \\( \\) \\a \\")]],
  ["x\\*\\*2 + y\\*\\*2", [text("x**2 + y**2")]],
  ["\\\\*a*", [text("\\"), em(text("a"))]],
  ["\\**a*", [text("*"), em(text("a"))]],
  ["*a\\*b*", [em(text("a*b"))]],
  ["*a\\* b", [text("*a* b")]],
  ["**a\\**", [text("**a**")]],
  ["**a** \\*b\\*", [strong(text("a")), text(" *b*")]],
  ["\\[x](https://a.com)", [text("[x](https://a.com)")]],
  ["[x\\](https://a.com)", [text("[x](https://a.com)")]],
  ["[a\\]b](https://a.com)", [link("https://a.com", text("a]b"))]],
  ["[*a\\**](https://a.com)", [link("https://a.com", em(text("a*")))]],
  ["\\\\[x](https://a.com)", [text("\\"), link("https://a.com", text("x"))]],
  // Markers must touch non-space text
  ["2 * 3 * 4", [text("2 * 3 * 4")]],
  ["2 ** 3 ** 4", [text("2 ** 3 ** 4")]],
  ["* spaced *", [text("* spaced *")]],
  ["** spaced **", [text("** spaced **")]],
  ["*spaced *", [text("*spaced *")]],
  ["**spaced **", [text("**spaced **")]],
  ["*** spaced ***", [text("*** spaced ***")]],
  ["*a * b*", [em(text("a * b"))]],
  // A run between a word and punctuation only closes, and one between punctuation and a word only opens
  ["Implemented A*, D* search", [text("Implemented A*, D* search")]],
  ["A*. B*.", [text("A*. B*.")]],
  ["x**, y**", [text("x**, y**")]],
  ["*a,*b", [text("*a,*b")]],
  ["**a,**b", [text("**a,**b")]],
  ["(*a*)", [text("("), em(text("a")), text(")")]],
  ["**38%**,", [strong(text("38%")), text(",")]],
  ["**(a)**", [strong(text("(a)"))]],
  ["*a,* b", [em(text("a,")), text(" b")]],
  // An emoji counts as punctuation, like any symbol, and a letter outside the basic plane as a letter
  ["a*😀*", [text("a*😀*")]],
  ["😀*!*", [text("😀"), em(text("!"))]],
  ["*!*😀", [em(text("!")), text("😀")]],
  ["*😀*a", [text("*😀*a")]],
  ["**😀**", [strong(text("😀"))]],
  ["a*𝐚*", [text("a"), em(text("𝐚"))]],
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
  // Links
  ["[site](https://a.com)", [link("https://a.com", text("site"))]],
  ["[site](http://a.com)", [link("http://a.com", text("site"))]],
  ["[mail](mailto:a@b.com)", [link("mailto:a@b.com", text("mail"))]],
  ["[site](HTTPS://a.com)", [link("HTTPS://a.com", text("site"))]],
  ["[two words](https://a.com/b?c=d#e)", [link("https://a.com/b?c=d#e", text("two words"))]],
  ["[wiki](https://a.com/b_(c))", [link("https://a.com/b_(c)", text("wiki"))]],
  ["see [a](https://a.com) and [b](https://b.com).", [
    text("see "),
    link("https://a.com", text("a")),
    text(" and "),
    link("https://b.com", text("b")),
    text("."),
  ]],
  // Links and bold or italic nest both ways
  ["**[x](https://a.com)**", [strong(link("https://a.com", text("x")))]],
  ["*[x](https://a.com)*", [em(link("https://a.com", text("x")))]],
  ["[**x**](https://a.com)", [link("https://a.com", strong(text("x")))]],
  ["[*x*](https://a.com)", [link("https://a.com", em(text("x")))]],
  ["[a ***b*** c](https://a.com)", [link("https://a.com", text("a "), strong(em(text("b"))), text(" c"))]],
  // A link is never inside another link
  ["[a [b](https://b.com) c](https://a.com)", [
    text("[a "),
    link("https://b.com", text("b")),
    text(" c](https://a.com)"),
  ]],
  ["[*[b](https://b.com)*](https://a.com)", [
    text("["),
    em(link("https://b.com", text("b"))),
    text("](https://a.com)"),
  ]],
  // Balanced brackets in the text and balanced parentheses in the url, at any depth
  ["[Paper [1]](https://a.com)", [link("https://a.com", text("Paper [1]"))]],
  ["[a [b [c]]](https://a.com)", [link("https://a.com", text("a [b [c]]"))]],
  ["[a [b] c [d]](https://a.com)", [link("https://a.com", text("a [b] c [d]"))]],
  ["[x](https://a.com/a_(b_(c)))", [link("https://a.com/a_(b_(c))", text("x"))]],
  ["[x](https://a.com/(((a))))", [link("https://a.com/(((a)))", text("x"))]],
  ["[x](https://a.com/(a)(b)) after", [link("https://a.com/(a)(b)", text("x")), text(" after")]],
  // An escaped bracket doesn't count towards the balance
  ["[a \\[ b](https://a.com)", [link("https://a.com", text("a [ b"))]],
  ["[a [b\\]](https://a.com)", [text("[a "), link("https://a.com", text("b]"))]],
  ["[a [b\\]] c](https://a.com)", [link("https://a.com", text("a [b]] c"))]],
  ["[a [b] \\]](https://a.com)", [link("https://a.com", text("a [b] ]"))]],
  ["[x](https://a.com/\\(b))", [link("https://a.com/\\(b)", text("x"))]],
  // Brackets and parentheses next to a link
  ["[Paper [1]](https://a.com) [b](https://b.com)", [
    link("https://a.com", text("Paper [1]")),
    text(" "),
    link("https://b.com", text("b")),
  ]],
  ["[[a](https://a.com)](https://b.com)", [text("["), link("https://a.com", text("a")), text("](https://b.com)")]],
  ["[a [b [c](https://c.com)]](https://a.com)", [
    text("[a [b "),
    link("https://c.com", text("c")),
    text("]](https://a.com)"),
  ]],
  ["(see [x](https://a.com/(b)))", [text("(see "), link("https://a.com/(b)", text("x")), text(")")]],
  // Markers inside a url are not parsed
  ["[x](https://a.com/*a*)", [link("https://a.com/*a*", text("x"))]],
  ["[x](https://a.com/**a**)", [link("https://a.com/**a**", text("x"))]],
  ["*[x](https://a.com/*a)*", [em(link("https://a.com/*a", text("x")))]],
  ["**[x](https://a.com/**a)**", [strong(link("https://a.com/**a", text("x")))]],
  ["*a [x](https://a.com/*b*) c*", [em(text("a "), link("https://a.com/*b*", text("x")), text(" c"))]],
  // A marker can't close across the edge of a link
  ["*[a*](https://a.com)", [text("*"), link("https://a.com", text("a*"))]],
  ["[*a](https://a.com)*", [link("https://a.com", text("*a")), text("*")]],
  ["*[a*](https://a.com)*", [em(link("https://a.com", text("a*")))]],
  // Whitespace in the url makes the link literal
  ['[x](https://a.com "title")', [text('[x](https://a.com "title")')]],
  ["[x](https://a.com b)", [text("[x](https://a.com b)")]],
  ["[x]( https://a.com)", [text("[x]( https://a.com)")]],
  ["[x](https://a.com )", [text("[x](https://a.com )")]],
  // Empty link text or an empty url
  ["[](https://a.com)", [text("[](https://a.com)")]],
  ["[ ](https://a.com)", [text("[ ](https://a.com)")]],
  ["[x]()", [text("[x]()")]],
  ["[x]( )", [text("[x]( )")]],
  ["[]()", [text("[]()")]],
  ["[x](https://)", [text("[x](https://)")]],
  ["[x](http:)", [text("[x](http:)")]],
  ["[x](mailto:)", [text("[x](mailto:)")]],
  // A url has to parse and have something to go to
  ["[x](https://?)", [text("[x](https://?)")]],
  ["[x](https://#)", [text("[x](https://#)")]],
  ["[x](https://:)", [text("[x](https://:)")]],
  ["[x](http://?a)", [text("[x](http://?a)")]],
  ["[x](mailto:?)", [text("[x](mailto:?)")]],
  ["[x](https://\u0001)", [text("[x](https://\u0001)")]],
  ["[x](https://a.com\u0001)", [text("[x](https://a.com\u0001)")]],
  // A web url without `//` resolves against the page, so it wouldn't leave the app's own site
  ["[x](https:a.com)", [text("[x](https:a.com)")]],
  ["[x](https:/a.com)", [text("[x](https:/a.com)")]],
  ["[x](http:a.com)", [text("[x](http:a.com)")]],
  ["[x](https:\\a.com)", [text("[x](https:\\a.com)")]],
  ["[x](HTTPS:a.com)", [text("[x](HTTPS:a.com)")]],
  ["[x](HTTPS://a.com)", [link("HTTPS://a.com", text("x"))]],
  // A url needs an explicit scheme
  ["[x](github.com)", [text("[x](github.com)")]],
  ["[x](github.com:8080)", [text("[x](github.com:8080)")]],
  ["[x](//github.com)", [text("[x](//github.com)")]],
  ["[x](/about)", [text("[x](/about)")]],
  ["[x](#top)", [text("[x](#top)")]],
  // Malformed links
  ["[x]", [text("[x]")]],
  ["[x](", [text("[x](")]],
  ["[x](https://a.com", [text("[x](https://a.com")]],
  ["[x](https://a.com/(b)", [text("[x](https://a.com/(b)")]],
  ["[x] (https://a.com)", [text("[x] (https://a.com)")]],
  ["[x", [text("[x")]],
  ["x](https://a.com)", [text("x](https://a.com)")]],
  ["(https://a.com)", [text("(https://a.com)")]],
  ["[", [text("[")]],
  ["a [b] c", [text("a [b] c")]],
  // A literal link keeps the Markdown around it
  ["**[x](github.com)**", [strong(text("[x](github.com)"))]],
  ["[x] **b**", [text("[x] "), strong(text("b"))]],
  ["**a** [x](javascript:y) *b*", [strong(text("a")), text(" [x](javascript:y) "), em(text("b"))]],
  ["**[x](javascript:y)**", [strong(text("[x](javascript:y)"))]],
  ["*[x](javascript:y)*", [em(text("[x](javascript:y)"))]],
  ['**[x](https://a.com "title")**', [strong(text('[x](https://a.com "title")'))]],
  ["[x](javascript:y) [z](https://a.com)", [text("[x](javascript:y) "), link("https://a.com", text("z"))]],
  // A marker can't close across the edge of a literal link
  ["*[a*](javascript:y)", [text("*[a*](javascript:y)")]],
  ["[*a](javascript:y)*", [text("[*a](javascript:y)*")]],
  ["*[a*](javascript:y)*", [em(text("[a*](javascript:y)"))]],
  // A rejected link source shows exactly as typed, backslashes included
  ["[x](javascript:\\*a\\*)", [text("[x](javascript:\\*a\\*)")]],
  ["[\\*x](javascript:a)", [text("[\\*x](javascript:a)")]],
  ["*a [b](javascript:\\*) c*", [em(text("a [b](javascript:\\*) c"))]],
  ["5\\*3 [x](javascript:\\*)", [text("5*3 [x](javascript:\\*)")]],
  // HTML is text, and so are its entities
  ["**<script>**", [strong(text("<script>"))]],
  ["[<script>](https://a.com)", [link("https://a.com", text("<script>"))]],
] as const) {
  test(`parseInlineMarkdown(${JSON.stringify(input)})`, () => {
    assert.deepEqual(parseInlineMarkdown(input), tokens);
  });
}

// None of these makes a link or any other element: the whole source stays one text token.
for (const input of [
  // HTML
  "<script>",
  "<script>alert(1)</script>",
  "<img src=x onerror=alert(1)>",
  "<b>x</b>",
  "&lt;b&gt;",
  // Urls that aren't http, https or mailto
  "[x](javascript:alert(1))",
  "[x](JaVaScRiPt:alert(1))",
  "[x]( javascript:alert(1))",
  "[x](java\tscript:alert(1))",
  "[x](java\nscript:alert(1))",
  "[x](\u0001javascript:alert(1))",
  "[x](data:text/html,x)",
  "[x](data:text/html,<script>alert(1)</script>)",
  "[x](vbscript:x)",
  "[x](vbscript:msgbox(1))",
  "[x](file:///etc/passwd)",
  "[x](//evil.com)",
  "[x](/relative)",
  "[x](#a)",
  "[x](github.com)",
  "[x](javascript&colon;alert(1))",
  // No Markdown is parsed inside a link whose url is rejected
  "[x](javascript:*a*)",
  "[x](javascript:**a**)",
  "[**x**](javascript:y)",
  "[*x*](javascript:y)",
  "[***x***](javascript:y)",
  "[**x**](github.com)",
  "[*x*](github.com)",
  "[*x*](/relative)",
  "[**x**](https://)",
  "[**x**]()",
  '[**x**](https://a.com "title")',
  '[x](https://a.com "*title*")',
  "[x](java\tscript:*a*)",
  "[x](\u0001javascript:*a*)",
  // Unbalanced brackets or parentheses make no link
  "[x](https://a.com/(b)",
  "[a b]](https://a.com)",
  "[x](https://a.com/((b)",
  "[x]((https://a.com)",
  // A rejected well-formed source stays literal at any depth, with no Markdown inside it
  "[x](javascript:*a*((1)))",
  "[x](javascript:*a*(((1)(2))))",
  "[*x*](javascript:*a*((1)))",
  "[a [1]](javascript:*a*((1)))",
  // Or inside one with blank text
  "[ ](https://a.com/*a*)",
]) {
  test(`parseInlineMarkdown(${JSON.stringify(input)}) stays literal`, () => {
    assert.deepEqual(parseInlineMarkdown(input), [text(input)]);
  });
}

// Quadratic parsing takes about a minute on these, so the limit leaves room for a slow machine.
for (const [name, unit] of [
  ["unclosed markers", "*a "],
  ["unclosed markers of two sizes", "*a **b "],
  ["unclosed markers between links", "*a [b](https://a.com) "],
  ["escaped asterisks", "\\*a "],
  ["escaped brackets", "\\[a\\]("],
  ["unclosed markers between escapes", "*a \\* "],
  ["unmatched brackets", "a [ ] ]"],
  ["nested brackets", "[[[a]]] "],
  ["opening parentheses after a label", "[a]((("],
  ["opening parentheses", "[a]("],
  ["double opening parentheses", "[a](("],
  ["closing parentheses", "[a](b)) "],
  ["unclosed links around a link", "[a [b](https://b.com) "],
  ["unclosed links with escapes", "[a \\[b](https://b.com) \\] "],
  ["opening brackets", "["],
  ["opening brackets and escapes", "[\\[ \\]"],
  ["labels holding labels", "[a [b] "],
  ["markers around unclosed links", "*[a [b](https://b.com) "],
] as const) {
  test(`parseInlineMarkdown stays fast on 112 KB of ${name}`, () => {
    const input = unit.repeat(Math.ceil((112 * 1024) / unit.length));
    const start = performance.now();
    parseInlineMarkdown(input);
    assert.ok(performance.now() - start < 5000);
  });
}
