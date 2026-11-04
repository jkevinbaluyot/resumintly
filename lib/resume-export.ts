import { joinPresent } from "./join-present.ts";
import type { Resume } from "./resume-schema.ts";

// A name this long takes at most 200 bytes, as a code point is at most 4 bytes in
// UTF-8. With the 23 bytes around it the file name stays under the 255 byte limit
// of common filesystems, leaving room for the " (1)" a browser adds to a repeat
// download.
const MAX_NAME_CODE_POINTS = 50;

const REVOKE_URL_DELAY_MS = 40_000;

// The file name of an exported resume. Only letters, marks and numbers of the name
// are kept, with dashes between them, so the result is safe on any OS. Invisible
// format characters (bidi marks, soft hyphens) are removed, as they sit inside
// words. The date is the local one, the day the user sees on their calendar.
export function resumeFileName(fullName: string, date: Date): string {
  const words = fullName
    .replace(/\p{Cf}/gu, "")
    .normalize("NFC")
    .split(/[^\p{L}\p{M}\p{N}]+/u);
  const name = Array.from(joinPresent(words, "-"))
    .slice(0, MAX_NAME_CODE_POINTS)
    .join("")
    .replace(/-$/, "");
  return `${joinPresent(["resume", name, localDate(date)], "-")}.json`;
}

// The contents of an exported resume: the resume itself, not the persist envelope
// around it in localStorage. Indented, as people may read the file.
export function resumeJson(resume: Resume): string {
  return `${JSON.stringify(resume, null, 2)}\n`;
}

// Downloads the resume as a JSON file. Browsers may read the file's URL some time
// after the click, so it is only revoked once the download has had time to start.
export function downloadResume(resume: Resume, date: Date = new Date()): void {
  const url = URL.createObjectURL(new Blob([resumeJson(resume)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = resumeFileName(resume.header.fullName, date);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_URL_DELAY_MS);
}

function localDate(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
