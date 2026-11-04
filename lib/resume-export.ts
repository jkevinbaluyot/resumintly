import { joinPresent } from "./join-present.ts";
import type { Resume } from "./resume-schema.ts";

// A name this long takes at most 200 bytes, as a code point is at most 4 bytes in
// UTF-8. With the 23 bytes around it the file name stays under the 255 byte limit
// of common filesystems, leaving room for the " (1)" a browser adds to a repeat
// download.
const MAX_NAME_CODE_POINTS = 50;

const REVOKE_URL_DELAY_MS = 40_000;

// Invisible format characters (bidi marks, soft hyphens), apart from the joiners.
const INVISIBLE_FORMAT = /(?![‌‍])\p{Cf}/gu;
// ZWNJ and ZWJ are part of the spelling in scripts such as Persian and Sinhala, but
// only after a letter or its mark and before another letter.
const STRAY_JOINER = /(?<![\p{L}\p{M}])[‌‍]|[‌‍](?!\p{L})/gu;

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

// The file name of an exported resume. Only letters, marks, numbers and joiners
// inside a word are kept, with dashes between words, so the result is safe on any
// OS. A word can't start with a mark, which has no letter to sit on. Other invisible
// format characters are removed, as they sit inside words. The date is the local one,
// the day the user sees on their calendar.
export function resumeFileName(fullName: string, date: Date): string {
  const words = fullName
    .replace(INVISIBLE_FORMAT, "")
    .replace(STRAY_JOINER, "")
    .normalize("NFC")
    .split(/[^\p{L}\p{M}\p{N}‌‍]+/u)
    .map((word) => word.replace(/^[\p{M}‌‍]+/u, ""));
  const name = cutToWholeCharacters(joinPresent(words, "-"), MAX_NAME_CODE_POINTS)
    .replace(/[-‌‍]+$/, "");
  return `${joinPresent(["resume", name, localDate(date)], "-")}.json`;
}

// The contents of an exported resume: the resume itself, not the persist envelope
// around it in localStorage. Indented, as people may read the file.
export function resumeJson(resume: Resume): string {
  return `${JSON.stringify(resume, null, 2)}\n`;
}

// Downloads the resume as a JSON file. Browsers may read the file's URL some time
// after the click, so it is only revoked once the download has had time to start.
export function downloadResume(resume: Resume): void {
  const url = URL.createObjectURL(new Blob([resumeJson(resume)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = resumeFileName(resume.header.fullName, new Date());
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_URL_DELAY_MS);
}

// The start of the text, in whole user-perceived characters, within the code point limit.
function cutToWholeCharacters(text: string, maxCodePoints: number): string {
  let kept = "";
  let codePoints = 0;
  for (const { segment } of graphemes.segment(text)) {
    codePoints += Array.from(segment).length;
    if (codePoints > maxCodePoints) break;
    kept += segment;
  }
  return kept;
}

function localDate(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
