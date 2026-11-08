import { z } from "zod";
import { RESUME_SCHEMA_VERSION, ResumeSchema, migrateResume } from "./resume-schema.ts";
import type { Resume } from "./resume-schema.ts";

// An exported resume is a few KB, so a file over this size is not one.
export const MAX_IMPORT_BYTES = 1024 * 1024;
// The limit as shown to people, e.g. "1 MB".
const MAX_IMPORT_SIZE = `${Math.round(MAX_IMPORT_BYTES / (1024 * 1024))} MB`;

// Only the version is read here, to tell a newer file from a wrong one before the
// full schema runs.
const VersionProbeSchema = z.object({ schemaVersion: z.number().int().positive() });

export type ImportResult = { ok: true; resume: Resume } | { ok: false; error: string };

// Reads a resume file and checks it. The size is checked first, from the file's own
// metadata, so a huge file is never read into memory or parsed.
export async function readResumeFile(file: File): Promise<ImportResult> {
  if (file.size > MAX_IMPORT_BYTES) {
    return { ok: false, error: `This file is larger than ${MAX_IMPORT_SIZE}, so it can't be a resume exported from this app.` };
  }
  let data: unknown;
  try {
    data = JSON.parse(await file.text());
  } catch {
    return { ok: false, error: "This file isn't valid JSON. Choose a resume file exported from this app." };
  }
  const probe = VersionProbeSchema.safeParse(data);
  if (!probe.success) {
    return { ok: false, error: "This file isn't a resume exported from this app." };
  }
  if (probe.data.schemaVersion > RESUME_SCHEMA_VERSION) {
    return { ok: false, error: "This file is from a newer version of Resumintly. Update the app and try again." };
  }
  // Migrate before validating: the schema only accepts the current version. A failed
  // upgrade means the file is not a resume this app can read, so it is reported, not thrown.
  let migrated: unknown;
  try {
    migrated = migrateResume(data, probe.data.schemaVersion);
  } catch {
    return { ok: false, error: "This file isn't a valid resume, so it couldn't be read." };
  }
  const parsed = ResumeSchema.safeParse(migrated);
  if (!parsed.success) {
    // Issue paths point into the migrated data, so values are looked up there.
    return { ok: false, error: describeIssue(parsed.error.issues[0], migrated) };
  }
  return { ok: true, resume: parsed.data };
}

const EXPECTED_TYPE_WORDS: Record<string, string> = {
  string: "text",
  number: "a number",
  int: "a whole number",
  boolean: "true or false",
  array: "a list",
  object: "a group of fields",
};

// "fullName" -> "full name"; array positions are shown from 1.
function describeLocation(path: PropertyKey[]): string {
  if (path.length === 0) return "the file";
  return path
    .map((key) =>
      typeof key === "number" ? `item ${key + 1}` : String(key).replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase(),
    )
    .join(" › ");
}

function valueAt(data: unknown, path: PropertyKey[]): unknown {
  let value = data;
  for (const key of path) {
    if (typeof value !== "object" || value === null) return undefined;
    value = Reflect.get(value, key);
  }
  return value;
}

// Turns the first schema issue into a sentence a person can act on. Messages the schema
// sets itself are kept; Zod's default wording is replaced.
function describeIssue(issue: z.core.$ZodIssue, data: unknown): string {
  const prefix = "This file isn't a valid resume:";
  const parentPath = issue.path.slice(0, -1);
  if (issue.code === "custom" || (issue.code === "invalid_format" && issue.format === "regex")) {
    // The schema's own message already names the field, so only where it sits is added.
    const message = `${issue.message}.`;
    return parentPath.length === 0 ? `${prefix} ${message}` : `${prefix} ${describeLocation(parentPath)}: ${message}`;
  }
  // Ids never show in the editor, so a bad one is reported against its item.
  if (issue.path.at(-1) === "id" && parentPath.length > 0) {
    return `${prefix} ${describeLocation(parentPath)} is damaged.`;
  }
  const location = describeLocation(issue.path);
  if (issue.code === "invalid_type") {
    if (valueAt(data, issue.path) === undefined) return `${prefix} ${location} is missing.`;
    return `${prefix} ${location} should be ${EXPECTED_TYPE_WORDS[issue.expected] ?? "a different kind of value"}.`;
  }
  if (issue.code === "invalid_value") {
    return `${prefix} ${location} has a value this app doesn't know.`;
  }
  return `${prefix} ${location} is not valid.`;
}
