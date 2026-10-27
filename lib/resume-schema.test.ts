import { test } from "node:test";
import assert from "node:assert/strict";
import { ResumeSchema } from "./resume-schema.ts";
import type { Resume } from "./resume-schema.ts";

// The draft data model from the spec, written out by hand only to check the
// inferred type against it. App code must use the exported `Resume` type.
type DraftResume = {
  schemaVersion: 1;
  settings: {
    template: "harvard";
    accentColor: string;
    sectionOrder: ("summary" | "education" | "experience" | "skills")[];
  };
  header: {
    fullName: string;
    email: string;
    phone: string;
    location: string;
    links: { id: string; label?: string; url: string }[];
  };
  summary: { visible: boolean; text: string };
  education: {
    visible: boolean;
    items: { id: string; school: string; location: string; degree: string; dates: string }[];
  };
  experience: {
    visible: boolean;
    items: {
      id: string;
      company: string;
      title: string;
      location: string;
      dates: string;
      bullets: string[];
    }[];
  };
  skills: { visible: boolean; items: { id: string; label: string; items: string[] }[] };
  references: {
    visible: boolean;
    mode: "full" | "onRequest";
    items: {
      id: string;
      name: string;
      title: string;
      company: string;
      email: string;
      phone: string;
    }[];
  };
};

type Equals<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

// Fails `tsc --noEmit` if the inferred type drifts from the draft model.
const resumeMatchesDraft: Equals<Resume, DraftResume> = true;

const validResume: Resume = {
  schemaVersion: 1,
  settings: {
    template: "harvard",
    accentColor: "#1a2B3c",
    sectionOrder: ["experience", "education", "skills", "summary"],
  },
  header: {
    fullName: "Ada Lovelace",
    email: "ada@example.com",
    phone: "+44 20 0000 0000",
    location: "London, UK",
    links: [
      { id: "link-1", label: "Website", url: "https://example.com" },
      { id: "link-2", url: "github.com/ada" },
    ],
  },
  summary: { visible: true, text: "Mathematician and writer." },
  education: {
    visible: true,
    items: [
      {
        id: "edu-1",
        school: "University of London",
        location: "London, UK",
        degree: "Mathematics",
        dates: "1832 - 1835",
      },
    ],
  },
  experience: {
    visible: true,
    items: [
      {
        id: "exp-1",
        company: "Analytical Engine Project",
        title: "Analyst",
        location: "",
        dates: "1842 - 1843",
        bullets: ["Wrote the first published algorithm.", ""],
      },
    ],
  },
  skills: {
    visible: false,
    items: [{ id: "skill-1", label: "Languages", items: ["English", "French"] }],
  },
  references: {
    visible: true,
    mode: "onRequest",
    items: [
      {
        id: "ref-1",
        name: "Charles Babbage",
        title: "Professor",
        company: "University of Cambridge",
        email: "",
        phone: "",
      },
    ],
  },
};

test("the inferred Resume type matches the draft model", () => {
  assert.equal(resumeMatchesDraft, true);
});

test("a valid resume parses", () => {
  const result = ResumeSchema.safeParse(validResume);
  assert.equal(result.success, true);
});

test("parsing a valid resume returns the same data", () => {
  const parsed = ResumeSchema.parse(structuredClone(validResume));
  assert.deepEqual(parsed, validResume);
});

test("a resume without settings.template defaults to harvard", () => {
  const input: Record<string, unknown> = { ...validResume.settings };
  delete input.template;
  const parsed = ResumeSchema.parse({ ...validResume, settings: input });
  assert.equal(parsed.settings.template, "harvard");
});

test("an unknown settings.template fails at that path", () => {
  const result = ResumeSchema.safeParse({
    ...validResume,
    settings: { ...validResume.settings, template: "modern" },
  });
  assert.equal(result.success, false);
  assert.deepEqual(
    result.error?.issues.map((issue) => issue.path),
    [["settings", "template"]],
  );
});

test("a resume without settings.accentColor defaults to #000000", () => {
  const input: Record<string, unknown> = { ...validResume.settings };
  delete input.accentColor;
  const parsed = ResumeSchema.parse({ ...validResume, settings: input });
  assert.equal(parsed.settings.accentColor, "#000000");
});

for (const accentColor of ["#1F3A5F", "#1f3a5f"]) {
  test(`settings.accentColor accepts ${accentColor}`, () => {
    const parsed = ResumeSchema.parse({
      ...validResume,
      settings: { ...validResume.settings, accentColor },
    });
    assert.equal(parsed.settings.accentColor, accentColor);
  });
}

for (const accentColor of ["000000", "#FFF", "#12345G", "#1234567", "navy"]) {
  test(`settings.accentColor rejects ${JSON.stringify(accentColor)} with a readable message`, () => {
    const result = ResumeSchema.safeParse({
      ...validResume,
      settings: { ...validResume.settings, accentColor },
    });
    assert.equal(result.success, false);
    const issues = result.error?.issues ?? [];
    assert.deepEqual(
      issues.map((issue) => issue.path),
      [["settings", "accentColor"]],
    );
    assert.match(issues[0]?.message ?? "", /hex color like #/);
  });
}

for (const mode of ["full", "onRequest"] as const) {
  test(`references.mode accepts ${mode}`, () => {
    const parsed = ResumeSchema.parse({
      ...validResume,
      references: { ...validResume.references, mode },
    });
    assert.equal(parsed.references.mode, mode);
  });
}

test("references.items are kept when mode is onRequest", () => {
  const references = { ...validResume.references, mode: "onRequest" };
  const parsed = ResumeSchema.parse({ ...validResume, references });
  assert.deepEqual(parsed.references.items, validResume.references.items);
});

for (const mode of ["onrequest", "hidden", ""]) {
  test(`references.mode rejects ${JSON.stringify(mode)}`, () => {
    const result = ResumeSchema.safeParse({
      ...validResume,
      references: { ...validResume.references, mode },
    });
    assert.equal(result.success, false);
    assert.deepEqual(
      result.error?.issues.map((issue) => issue.path),
      [["references", "mode"]],
    );
  });
}

test("a resume without references.mode fails at that path", () => {
  const references: Record<string, unknown> = { ...validResume.references };
  delete references.mode;
  const result = ResumeSchema.safeParse({ ...validResume, references });
  assert.equal(result.success, false);
  assert.deepEqual(
    result.error?.issues.map((issue) => issue.path),
    [["references", "mode"]],
  );
});
