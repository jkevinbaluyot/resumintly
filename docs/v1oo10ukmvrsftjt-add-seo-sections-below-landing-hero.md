---
ticket: v1oo10ukmvrsftjt
branch: v1oo10ukmvrsftjt-add-seo-sections-below-landing-hero
base: main
---

# Add the SEO sections below the landing hero

## What changed

`/` now has static SEO content below the hero: the tagline H2, then an H2 each for no account, free PDF, ATS-friendly, the Harvard template, privacy and the FAQ. The FAQ is nine native `<details>` built from a plain data module. Everything is a Server Component, so it all shows with JS disabled.

## Why it's built this way

- The ticket's six sections don't match the draft's structure, so the user approved a mapping: the draft's four "Why it's different" cards become separate H2 sections, with the "Private by design" card merged into the Privacy section. The draft's "How it works", final call to action and "No sign-up. No watermark. No catch." heading are left out.
- A min-height wrapper in `app/page.tsx` keeps the hero centred in the first viewport, because `justify-center` on `<main>` has no effect once the page outgrows the screen. `landing-hero.tsx` is untouched.
- FAQ entries are plain strings with the draft's emphasis dropped, so the JSON-LD ticket can reuse the same text as the visible FAQ.

## Key files

- `lib/landing-faq.ts`: `landingFaq`, the FAQ source for the page and for later JSON-LD.
- `components/landing/landing-sections.tsx`: section order and the card sections.
- `app/page.tsx`: the hero wrapper.

## Watch out for

- The FAQ and privacy copy promise Import JSON, which is still a no-op until its ticket ships.
- The draft marks "Harvard's career services resume guides" as unconfirmed.
- "sign up" no longer appears in the page copy, so the metadata ticket has to carry that keyword.
- The wrapper's `calc` repeats the header height and `<main>`'s padding. Change them together; a test pins the exact classes.
- `components/landing/landing-sections.test.ts` checks colour classes with its own small parser, and it fails on `className={...}` in those files.
- The Lighthouse check and keyboard expansion were not run by hand.
