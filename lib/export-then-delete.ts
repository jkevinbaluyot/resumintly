import { downloadResume } from "./resume-export.ts";
import { ResumeSchema, type Resume } from "./resume-schema.ts";

/**
 * Runs `exportStep`, then `deleteStep` once the export has started. Returns false, deleting
 * nothing, when the export throws, so the caller can say the export failed. A throw from
 * `deleteStep` isn't caught: by then the export has started, so it isn't a failed export.
 */
export function exportThenDelete(exportStep: () => void, deleteStep: () => void): boolean {
  try {
    exportStep();
  } catch {
    return false;
  }
  deleteStep();
  return true;
}

/**
 * Downloads the resume only when it passes the schema, so the file can be imported again.
 * Otherwise downloads nothing and throws, so the resume isn't deleted in favour of a file
 * that can't bring it back.
 */
export function downloadValidResume(resume: Resume, download: (resume: Resume) => void = downloadResume): void {
  const result = ResumeSchema.safeParse(resume);
  if (!result.success) {
    throw new Error("The resume doesn't pass the schema, so its export couldn't be imported again", {
      cause: result.error,
    });
  }
  download(result.data);
}
