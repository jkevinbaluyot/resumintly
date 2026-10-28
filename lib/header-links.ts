import { isSafeLinkUrl, type HeaderLink } from "./resume-schema.ts";

// The href for a header link. Stored urls stay as typed; a url without a
// scheme gets `https://` here, at render time. Empty or unsafe urls get no href.
export function linkHref(url: string): string | undefined {
  const trimmed = url.trim();
  if (trimmed === "" || !isSafeLinkUrl(trimmed)) return undefined;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return trimmed;
  return `https://${trimmed.replace(/^\/\//, "")}`;
}

// The text a header link shows: its label if set, else the url without its
// scheme (`https://`, `http://`, `mailto:`), leading `//` or trailing `/`.
export function linkText(link: Pick<HeaderLink, "label" | "url">): string {
  const label = link.label?.trim();
  if (label) return label;
  return link.url
    .trim()
    .replace(/^(https?:|mailto:)/i, "")
    .replace(/^\/\//, "")
    .replace(/\/$/, "");
}
