---
ticket: v1oo10ukmvrsftjt
branch: v1oo10ukmvrsftjt-add-seo-sections-below-landing-hero
base: main
---

# Add the SEO sections below the landing hero

## What changed

`/` now has static SEO content below the hero: the tagline H2, then an H2 each for no account, free PDF, ATS-friendly and privacy. Everything is a Server Component, so it all shows with JS disabled.

## Why it's built this way

- The ticket's six sections don't match the draft's structure, so the user approved a mapping: the draft's four "Why it's different" cards become separate H2 sections, with the "Private by design" card merged into the Privacy section. The draft's "How it works", final call to action and "No sign-up. No watermark. No catch." heading are left out. The Harvard template guide and the FAQ were built, then dropped from this ticket at the user's request.
- A min-height wrapper in `app/page.tsx` keeps the hero centred in the first viewport, because `justify-center` on `<main>` has no effect once the page outgrows the screen. `landing-hero.tsx` is untouched.

## Key files

- `components/landing/landing-sections.tsx`: section order and the card sections.
- `app/page.tsx`: the hero wrapper.

## Watch out for

- The privacy copy promises Import JSON, which is still a no-op until its ticket ships.
- "sign up" no longer appears in the page copy, so the metadata ticket has to carry that keyword.
- The hero wrapper's `calc` repeats the 4rem header height. Change them together.
- `components/landing/landing-sections.test.ts` bans palette colours, arbitrary colours and inline styles by pattern. It does not check that a class is a real token.
- The Lighthouse check was not run by hand.
