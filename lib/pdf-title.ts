import { joinPresent } from "./join-present.ts";

// The document title while printing, which Save as PDF suggests as the file
// name. Whitespace, control characters and filename-unsafe characters separate
// the name's words; dashes and minus signs count too, so typed ones can't double
// up or dangle next to them. Invisible format characters (bidi marks, soft
// hyphens) are removed, as they sit inside words, and so are dots starting a word,
// as a leading one would make a hidden file.
export function pdfTitle(fullName: string): string {
  const words = fullName
    .replace(/\p{Cf}/gu, "")
    .split(/[\s\p{Cc}\p{Pd}−/\\:*?"<>|]+/u)
    .map((word) => word.replace(/^\.+/, ""));
  return joinPresent([...words, "Resume"], "-");
}
