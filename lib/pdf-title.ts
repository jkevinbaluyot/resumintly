// The document title while printing, which Save as PDF suggests as the file
// name. Whitespace and filename-unsafe characters separate the name's words;
// hyphens count too, so typed ones can't double up or dangle next to them.
export function pdfTitle(fullName: string): string {
  return [...fullName.split(/[\s/\\:*?"<>|-]+/), "Resume"]
    .filter((word) => word !== "")
    .join("-");
}
