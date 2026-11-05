---
ticket: 35oyoshamvn5vtdg
branch: 35oyoshamvn5vtdg-add-per-page-seo-metadata
base: main
---

# Add per-page SEO metadata

## What changed

`/`, `/privacy` and `/builder` each have their own title, description and canonical URL on `https://resumintly.kevzz.dev`. The app is renamed from Resumaker to Resumintly in the UI, page titles, README and `CLAUDE.md`. The ticket's host and scope changed during the work: the site moved to `resumintly.kevzz.dev`, and the owner added the rename.

## Why it's built this way

- `SITE_URL` is a constant, not an env var, and stays out of `next.config.ts`. The root layout turns it into `metadataBase`, and pages give their canonical as a relative path, so it is the only place the host is set.
- Titles and descriptions live in `PAGE_COPY` in `lib/`, because Node can't load `.tsx` and unit tests can't import pages.
- Plain title strings, no title template: the landing title must match exactly.
- No `alternates` in the layout, because `/404` would inherit that canonical.
- `/builder` keeps `noindex` and also has a canonical. The owner confirmed this.

## Key files

- `lib/site-metadata.ts`: `SITE_URL` and `PAGE_COPY`
- `app/layout.tsx`: `metadataBase` and the fallback title
- `tests/routes.test.ts`: built-HTML checks for titles, descriptions and canonicals
- `lib/resume-storage.test.ts`: pins the literal `resume` key, so saved resumes keep loading

## Watch out for

- A deliberate host change means updating `SITE_URL` and the one literal in `lib/site-metadata.test.ts`.
- Canonicals point at the production host on deploy previews too.
- The canonical for `/` renders with no trailing slash, so it equals `SITE_URL`. Don't use `new URL("/", base).href` as an expected value.
- `tests/netlify.test.ts` bans `https://` links in built pages and exempts `rel="canonical"` only. The next external link added there still fails it.
- The GitHub repo URL and the npm package name keep the old name on purpose. `document.title` fixtures in `components/builder/builder-frame.test.ts` also still say "Resumaker"; they are arbitrary values.
- Older branch docs in `docs/` keep the old name; they are frozen.
- No test asserts the privacy body copy or the root fallback title.
