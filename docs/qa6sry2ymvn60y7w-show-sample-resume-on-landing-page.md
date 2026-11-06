---
ticket: qa6sry2ymvn60y7w
branch: qa6sry2ymvn60y7w-show-sample-resume-on-landing-page
base: v1oo10ukmvrsftjt-add-seo-sections-below-landing-hero
---

# Show a sample resume on the landing page

## What changed

The "Harvard template" section of `/` shows the example resume (`exampleResume`) through `HarvardTemplate`, as the first A4 page scaled down with CSS `zoom` (0.29 on phones, 0.6 from `sm`). It is a Server Component, so it adds no client JavaScript and no Paged.js. It is `aria-hidden`, `inert` and `print:hidden`. The hero is untouched.

## Why it's built this way

- `HarvardTemplate` takes an optional `decorative` prop. When it's set, the name and section titles render as `div`s with the same classes, and links render as underlined `span`s. Without this, the sample would add a second `<h1>`, extra `<h2>`s and outbound links to a made-up profile to `/`, breaking the page's heading tests and its SEO outline. The user chose plain text over hidden anchors. The default output is unchanged, so the builder still gets real headings and links.
- The rule that drops the first entry's top margin under a title is now `[[data-section-title]+&]:mt-0`, keyed on a `data-section-title` attribute on the title in both modes. `h2+&` stopped matching once the title could be a `div`. `section>:first-child+&` broke sections that Paged.js continues on the next page without their title.
- Only the first page is shown (`h-[297mm] overflow-hidden`), with no paginator. The whole fixture fits on it.

## Key files

- `components/landing/landing-harvard-sample.tsx`: the scaled sheet
- `components/harvard-template/harvard-template.tsx`: the `decorative` prop, passed down to the header, sections, experience bullets, inline Markdown and links
- `tests/bundle.test.ts`: checks that the `/` scripts include neither Paged.js nor dnd-kit

## Watch out for

- The dnd-kit bundle check passes trivially until dnd-kit is installed. Its markers (`DndDescribedBy`, `DndLiveRegion`) are ids that `@dnd-kit/core` uses. When dnd-kit lands, add a "some chunk has dnd-kit" sanity test like the Paged.js one.
- `tests/routes.test.ts` counts the Harvard guide's lists by `marker:text-accent`, because the sample has `<ul>`s of its own. It finds the sample by its `[zoom:0.29]` class.
- CSS `zoom` needs Firefox 126 or later. Older Firefox shows the sheet at full size, clipped.
- A new template component that renders an entry after a title needs the `[[data-section-title]+&]:mt-0` reset, and a heading or link it renders needs a `decorative` branch.
