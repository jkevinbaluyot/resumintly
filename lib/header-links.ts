import { isSafeLinkUrl, type HeaderLink } from "./resume-schema.ts";

// The href for a header link. Stored urls stay as typed; a url without a
// scheme gets `mailto:` if it is an email address, else `https://`, here at
// render time. Empty or unsafe urls get no href.
export function linkHref(url: string): string | undefined {
  const trimmed = url.trim();
  if (trimmed === "" || !isSafeLinkUrl(trimmed)) return undefined;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return trimmed;
  if (/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(trimmed)) return `mailto:${trimmed}`;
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

// The header links that can be shown: those with an href and some text, so a
// blank, scheme-only (`https://`) or unsafe url is left out.
export function renderableLinks(
  links: readonly HeaderLink[],
): { id: string; href: string; text: string }[] {
  return links.flatMap((link) => {
    const href = linkHref(link.url);
    const text = linkText(link);
    return href && text ? [{ id: link.id, href, text }] : [];
  });
}

// The values that are not blank, trimmed and joined by the separator, so an
// empty or whitespace-only value leaves no stray separator.
export function joinPresent(values: readonly string[], separator = " · "): string {
  return values
    .map((value) => value.trim())
    .filter((value) => value !== "")
    .join(separator);
}
