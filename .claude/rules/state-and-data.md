---
paths:
  - "lib/**/*.ts"
  - "**/*store*.ts"
  - "**/*schema*.ts"
---

# State and data rules

Zod is installed; the resume schema lives in `lib/resume-schema.ts`. Zustand is not installed yet. The store rules apply once it is added; do not add it without the ticket that calls for it.

## Zustand stores

- One store per domain (e.g. resume content, editor UI settings), not one global store.
- Put actions inside the store (`addSection`, `moveItem`), not in components. Components call actions; they never build the next state themselves.
- Read with narrow selectors (`useResumeStore((s) => s.basics.name)`), never the whole store. Whole-store reads re-render on every change.
- Persist with the `persist` middleware to localStorage. Always set `name` (the storage key), `version`, and a `migrate` function; bump `version` whenever the persisted shape changes.
- Expose a hydrated flag (set it in `onRehydrateStorage`, or read `persist.hasHydrated()`) so components can wait for stored data before rendering it (see `react-components.md`).
- Never import a store in a Server Component. Stores live in the browser only.

## Validation at boundaries

Anything that did not come from our own code in this session is untrusted.

- Validate with a Zod schema at every boundary: localStorage rehydrate (in `migrate` or a custom `storage`), imported JSON resume files, and URL params.
- Always use `safeParse` on untrusted data and handle the failure (keep defaults, show an error). Never `JSON.parse(...) as Resume`.
- Exported JSON must round-trip: what we export must pass our own import schema.
- Keep schemas in `lib/` and derive types from them (see `typescript.md`).
