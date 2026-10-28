import { isSafeLinkUrl } from "./resume-schema.ts";

// The href for a header link. Stored urls stay as typed; a url without a
// scheme gets `https://` here, at render time. Empty or unsafe urls get no href.
export function linkHref(url: string): string | undefined {
  const trimmed = url.trim();
  if (trimmed === "" || !isSafeLinkUrl(trimmed)) return undefined;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return trimmed;
  return `https://${trimmed.replace(/^\/\//, "")}`;
}
