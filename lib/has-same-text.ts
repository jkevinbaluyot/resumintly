/** Whether `a` and `b` hold the same text, ignoring whitespace, which lines and pages break at. */
export function hasSameText(a: string, b: string): boolean {
  return a.replace(/\s/g, "") === b.replace(/\s/g, "");
}
