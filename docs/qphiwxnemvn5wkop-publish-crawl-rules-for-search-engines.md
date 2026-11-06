---
ticket: qphiwxnemvn5wkop
branch: qphiwxnemvn5wkop-publish-crawl-rules-for-search-engines
base: main
---

# Publish crawl rules for search engines

## What changed

The static export now emits `out/sitemap.xml` and `out/robots.txt`. The sitemap lists only `/` and `/privacy`. robots.txt allows every crawler on every path and points to the sitemap. `/builder` is left out of the sitemap but not disallowed, so crawlers can reach it and read its `noindex, follow` meta.

## Why it's built this way

- The data lives in `lib/crawl-rules.ts` (`sitemapEntries`, `robotsRules`), built from `SITE_URL`, following the `lib/site-metadata.ts` pattern. Node can unit-test it, and `app/` stays thin.
- `app/sitemap.ts` and `app/robots.ts` are Next.js metadata routes. Each exports `dynamic = "force-static"`, because static export refuses route handlers without it.
- The `/` entry is `SITE_URL` with no trailing slash, so it matches the page's canonical.
- There's no `lastModified`, `changeFrequency` or `priority`. A build-time date would change the file on every build and make tests non-deterministic.
- `/builder` isn't disallowed: a disallowed page can't be crawled, so its noindex would never be seen.
- No new test was written for the `/builder` noindex meta. The existing check in `tests/routes.test.ts` already guards it.

## Key files

- `lib/crawl-rules.ts`: sitemap entries and robots rules
- `app/sitemap.ts`, `app/robots.ts`: metadata routes
- `tests/routes.test.ts`: built-output checks for both files and for the builder robots meta

## Watch out for

- A new indexable page must be added to `sitemapEntries()`. Nothing does it automatically, and the routes test pins the exact list.
- Don't put the literal host in `app/`, because `tests/routes.test.ts` fails on it. Use `SITE_URL`.
- Deploy previews serve sitemap and robots URLs that point at the production host, the same as the canonicals.
- The manual check (fetch both files on the deploy preview) hasn't been done yet.
