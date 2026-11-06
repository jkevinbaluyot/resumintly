---
ticket: qdbpm6g0mvn5wlmp
branch: qdbpm6g0mvn5wlmp-add-json-ld-structured-data-landing-page
base: main
---

# Add JSON-LD structured data to the landing page

## What changed

`/` now has one inline `<script type="application/ld+json">` that describes the app as a free schema.org `WebApplication` (`offers.price: 0`, USD). `/privacy` and `/builder` have no JSON-LD.

## Why it's built this way

- The ticket also asked for `FAQPage` JSON-LD, built from the FAQ data module. The visible FAQ and that module had already been removed from `/` at the user's request. Google requires FAQ markup to match visible content, so the user dropped `FAQPage` from this ticket.
- The JSON-LD has no `aggregateRating` or `review`. The app has no real ratings, and Google's policy forbids invented ones. Without them, Google's Rich Results Test will likely say the markup is not eligible for the software-app rich result. The user accepted that.
- The data lives in `lib/` and is built from `SITE_URL` and `PAGE_COPY["/"]`, following the per-page metadata pattern. Node can't load `.tsx` files, so the unit test covers the `lib/` module and the route test covers the built HTML.
- The tag is a plain `<script>` in `app/page.tsx`, as the Next.js JSON-LD guide shows. It doesn't use `next/script`. Putting it in the layout would leak it to every page.
- The user chose the values `applicationCategory: "BusinessApplication"` and `operatingSystem: "Any"`.

## Key files

- `lib/landing-json-ld.ts`: the JSON-LD object and `serializeJsonLd`.
- `app/page.tsx`: renders the tag.
- `tests/routes.test.ts`: the `jsonLdScripts` helper and the built-HTML checks.

## Watch out for

- `serializeJsonLd` escapes only `<`. That is enough for static data. Escape more characters if user data ever passes through it.
- `out/index.html` also contains an escaped copy of the JSON in the RSC payload. Tests must match the script tag, not a substring.
- The site name `Resumintly` is hard-coded, as it is in the `PAGE_COPY` titles.
- If the FAQ comes back, `FAQPage` JSON-LD should be built from the same data module as the visible FAQ.
- The Rich Results Test was not run by hand.
