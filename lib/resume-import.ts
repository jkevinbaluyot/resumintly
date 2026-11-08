import { z } from "zod";
import { RESUME_SCHEMA_VERSION, ResumeSchema } from "./resume-schema.ts";
import type { Resume } from "./resume-schema.ts";

// An exported resume is a few KB, so a file over this size is not one.
export const MAX_IMPORT_BYTES = 1024 * 1024;

// Only the version is read here, to tell a newer file from a wrong one before the
// full schema runs.
const VersionProbeSchema = z.object({ schemaVersion: z.number().int().positive() });

export type ImportResult = { ok: true; resume: Resume } | { ok: false; error: string };

// Reads a resume file and checks it. The size is checked first, from the file's own
// metadata, so a huge file is never read into memory or parsed.
export async function readResumeFile(file: File): Promise<ImportResult> {
  if (file.size > MAX_IMPORT_BYTES) {
    return { ok: false, error: "This file is larger than 1 MB, so it can't be a resume exported from this app." };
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
  // Migration of older versions goes here, before validation: the schema only accepts
  // the current version.
  const parsed = ResumeSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false, error: "This file isn't a resume exported from this app." };
  }
  return { ok: true, resume: parsed.data };
}
