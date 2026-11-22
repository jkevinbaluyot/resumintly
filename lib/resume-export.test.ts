import { test } from "node:test";
import assert from "node:assert/strict";
import { createExampleResume } from "./example-resume.ts";
import { resumeFileName, resumeJson } from "./resume-export.ts";
import { createEmptyResume, ResumeSchema } from "./resume-schema.ts";

// West of UTC, so a late evening is already the next day in UTC: the local-date tests below would
// pass in UTC even if the file name used the UTC date. Each test file runs in its own process.
process.env.TZ = "America/Los_Angeles";

const date = new Date(2026, 10, 4);

// Shows invisible and combining characters as escapes, so test names can be told apart.
const visible = (text: string) =>
  JSON.stringify(text).replace(/[\p{Cf}\p{M}]/gu, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`);

for (const [fullName, fileName] of [
  ["Jane Doe", "resume-Jane-Doe-2026-11-04.json"],
  ["Jane", "resume-Jane-2026-11-04.json"],
  ["  Jane   Doe  ", "resume-Jane-Doe-2026-11-04.json"],
  ["JANE doe", "resume-JANE-doe-2026-11-04.json"],
  ["José Núñez", "resume-José-Núñez-2026-11-04.json"],
  ["山田 太郎", "resume-山田-太郎-2026-11-04.json"],
  ["Jane Doe 3", "resume-Jane-Doe-3-2026-11-04.json"],
  ["", "resume-2026-11-04.json"],
  ["   ", "resume-2026-11-04.json"],
  ["\t\n", "resume-2026-11-04.json"],
  ["***", "resume-2026-11-04.json"],
  ["---", "resume-2026-11-04.json"],
  ["..", "resume-2026-11-04.json"],
  ["\u0001", "resume-2026-11-04.json"],
  ["\u200B", "resume-2026-11-04.json"],
  ["../a/b", "resume-a-b-2026-11-04.json"],
  ["a\\b", "resume-a-b-2026-11-04.json"],
  ["a:b*c?", "resume-a-b-c-2026-11-04.json"],
  ['a"b<c>d|e', "resume-a-b-c-d-e-2026-11-04.json"],
  ["O'Brien", "resume-O-Brien-2026-11-04.json"],
  ["J.R. Smith", "resume-J-R-Smith-2026-11-04.json"],
  ["Mary-Jane", "resume-Mary-Jane-2026-11-04.json"],
  ["Jane - Doe", "resume-Jane-Doe-2026-11-04.json"],
  ["-Jane-", "resume-Jane-2026-11-04.json"],
  ["Jane\u0001Doe", "resume-Jane-Doe-2026-11-04.json"],
  ["Jane\r\nDoe", "resume-Jane-Doe-2026-11-04.json"],
  ["Jane\u007FDoe", "resume-Jane-Doe-2026-11-04.json"],
  ["\u202AJane Doe\u202C", "resume-Jane-Doe-2026-11-04.json"],
  ["Jane\u00ADDoe", "resume-JaneDoe-2026-11-04.json"],
  ["Jane\u200BDoe", "resume-JaneDoe-2026-11-04.json"],
  ["CON", "resume-CON-2026-11-04.json"],
  ["\u0301", "resume-2026-11-04.json"],
  ["\u2764\uFE0F", "resume-2026-11-04.json"],
  ["a \u0301b", "resume-a-b-2026-11-04.json"],
  ["\u0639\u0644\u06CC\u200C\u0631\u0636\u0627", "resume-\u0639\u0644\u06CC\u200C\u0631\u0636\u0627-2026-11-04.json"],
  ["\u0DC1\u0DCA\u200D\u0DBB\u0DD3", "resume-\u0DC1\u0DCA\u200D\u0DBB\u0DD3-2026-11-04.json"],
  ["\u200CJane\u200D", "resume-Jane-2026-11-04.json"],
  ["Jane\u200C Doe", "resume-Jane-Doe-2026-11-04.json"],
  ["Jane \u200DDoe", "resume-Jane-Doe-2026-11-04.json"],
  ["\u0301\u200CJane", "resume-Jane-2026-11-04.json"],
  ["\u200C", "resume-2026-11-04.json"],
  ["\u{1F469}\u200D\u{1F4BB}", "resume-2026-11-04.json"],
] as const) {
  test(`resumeFileName(${visible(fullName)}) is ${visible(fileName)}`, () => {
    assert.equal(resumeFileName(fullName, date), fileName);
  });
}

test("resumeFileName normalises a decomposed name to NFC", () => {
  assert.equal(
    resumeFileName("Jose\u0301", date),
    "resume-Jos\u00E9-2026-11-04.json",
  );
});

test("resumeFileName composes letters that an invisible character separated", () => {
  assert.equal(
    resumeFileName("Jose\u200B\u0301", date),
    "resume-Jos\u00E9-2026-11-04.json",
  );
});

for (const [localDate, fileName] of [
  [new Date(2026, 0, 5, 23, 30), "resume-Jane-2026-01-05.json"],
  [new Date(2026, 0, 5, 0, 30), "resume-Jane-2026-01-05.json"],
  [new Date(2026, 11, 31, 23, 59), "resume-Jane-2026-12-31.json"],
  [new Date(2027, 0, 1, 0, 1), "resume-Jane-2027-01-01.json"],
] as const) {
  test(`resumeFileName uses the local date for ${fileName}, ${localDate.getHours()}h`, () => {
    assert.equal(resumeFileName("Jane", localDate), fileName);
  });
}

test("resumeFileName composes a mark that follows a stray joiner", () => {
  assert.equal(
    resumeFileName("Jose\u200D\u0301", date),
    "resume-Jos\u00E9-2026-11-04.json",
  );
});

test("resumeFileName keeps a name up to 50 code points whole", () => {
  const name = "a".repeat(50);
  assert.equal(resumeFileName(name, date), `resume-${name}-2026-11-04.json`);
});

test("resumeFileName cuts a longer name to 50 code points", () => {
  assert.equal(
    resumeFileName("a".repeat(51), date),
    `resume-${"a".repeat(50)}-2026-11-04.json`,
  );
});

test("resumeFileName does not split a surrogate pair when cutting", () => {
  assert.equal(
    resumeFileName("𠮷".repeat(300), date),
    `resume-${"𠮷".repeat(50)}-2026-11-04.json`,
  );
});

test("resumeFileName stays under the 255 byte limit with 4-byte characters", () => {
  const fileName = resumeFileName("𠮷".repeat(300), date);
  assert.ok(new TextEncoder().encode(fileName).length < 255);
});

test("resumeFileName trims a dash left at the end of the cut", () => {
  assert.equal(
    resumeFileName(`${"a".repeat(49)} bbbb`, date),
    `resume-${"a".repeat(49)}-2026-11-04.json`,
  );
});

for (const [script, base, mark] of [
  ["Thai", "\u0E01", "\u0E34"],
  ["Devanagari", "\u0915", "\u093F"],
] as const) {
  test(`resumeFileName does not cut a ${script} letter from its mark`, () => {
    assert.equal(
      resumeFileName(`${base.repeat(50)}${mark}`, date),
      `resume-${base.repeat(49)}-2026-11-04.json`,
    );
  });

  test(`resumeFileName keeps a ${script} letter and its mark that fit`, () => {
    assert.equal(
      resumeFileName(`${base.repeat(49)}${mark}${base}`, date),
      `resume-${base.repeat(49)}${mark}-2026-11-04.json`,
    );
  });
}

test("resumeFileName trims a joiner left at the end of the cut", () => {
  assert.equal(
    resumeFileName(`${"a".repeat(49)}\u200Cb`, date),
    `resume-${"a".repeat(49)}-2026-11-04.json`,
  );
});

test("resumeFileName uses the no-name form when the first character alone is over the limit", () => {
  assert.equal(resumeFileName(`a${"\u0301".repeat(60)}`, date), "resume-2026-11-04.json");
});

for (const [label, createResume] of [
  ["example", createExampleResume],
  ["empty", createEmptyResume],
] as const) {
  test(`resumeJson of the ${label} resume passes the schema and round-trips`, () => {
    const resume = createResume();
    const result = ResumeSchema.safeParse(JSON.parse(resumeJson(resume)));
    assert.ok(result.success);
    assert.deepEqual(result.data, resume);
  });

  test(`resumeJson of the ${label} resume has schemaVersion 2 at the top level`, () => {
    const parsed: unknown = JSON.parse(resumeJson(createResume()));
    assert.ok(typeof parsed === "object" && parsed !== null);
    assert.ok("schemaVersion" in parsed);
    assert.equal(parsed.schemaVersion, 2);
  });

  test(`resumeJson of the ${label} resume has no persist envelope`, () => {
    const parsed: unknown = JSON.parse(resumeJson(createResume()));
    assert.ok(typeof parsed === "object" && parsed !== null);
    assert.ok(!("state" in parsed));
    assert.ok(!("version" in parsed));
  });
}

test("resumeJson indents with 2 spaces and ends with a newline", () => {
  const json = resumeJson(createEmptyResume());
  assert.match(json, /^\{\n {2}"/);
  assert.ok(json.endsWith("}\n"));
});

test("resumeJson still serialises a resume that fails the schema", () => {
  const invalid = { ...createEmptyResume(), schemaVersion: 3 as unknown as 2 };
  assert.ok(!ResumeSchema.safeParse(invalid).success);
  assert.deepEqual(JSON.parse(resumeJson(invalid)), invalid);
});
