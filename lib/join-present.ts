// The values that are not blank, trimmed and joined by the separator, so an
// empty or whitespace-only value leaves no stray separator.
export function joinPresent(values: readonly string[], separator = " · "): string {
  return values
    .map((value) => value.trim())
    .filter((value) => value !== "")
    .join(separator);
}
