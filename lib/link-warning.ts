import { isSafeLinkUrl } from "./resume-schema.ts";

/** The warning for a link url the store refuses, as it would fail validation on the next load. */
export const LINK_UNSAVABLE = "This link can't be saved. Use a web or email address.";

/** The warning for a link url that is saved but doesn't look like a web address. */
export const LINK_NOT_WEB_ADDRESS = "This doesn't look like a web address.";

// The warning shown under a typed link url, if any. It never blocks the edit: a url that is
// merely odd (spaces, a host with no dot) is still saved; only an unsafe one is refused by the
// store. Empty urls, emails and `mailto:` links get no warning.
export function linkUrlWarning(url: string): string | undefined {
  const trimmed = url.trim();
  if (trimmed === "") return undefined;
  if (!isSafeLinkUrl(url)) return LINK_UNSAVABLE;
  if (/^mailto:/i.test(trimmed) || /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(trimmed)) return undefined;
  if (/\s/.test(trimmed)) return LINK_NOT_WEB_ADDRESS;
  const host = trimmed.replace(/^https?:[/\\]*/i, "").replace(/^\/\//, "").split(/[/?#]/)[0];
  return host.includes(".") ? undefined : LINK_NOT_WEB_ADDRESS;
}
