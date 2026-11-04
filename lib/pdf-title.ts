import { joinPresent } from "./join-present.ts";

// The document title while printing, which Save as PDF suggests as the file
// name. Whitespace, control characters and filename-unsafe characters separate
// the name's words; dashes of any kind count too, so typed ones can't double up
// or dangle next to them.
export function pdfTitle(fullName: string): string {
  return joinPresent([...fullName.split(/[\s\p{Cc}\p{Pd}/\\:*?"<>|]+/u), "Resume"], "-");
}
