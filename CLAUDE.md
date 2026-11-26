@AGENTS.md

# Resumintly

A Resumake clone: a static, client-only resume builder with a form editor, a live A4 preview and PDF export. Resume data stays in the browser. The site is a static export served by Netlify static hosting, with no server or backend (details in `.claude/rules/nextjs.md`).

## Gotchas

- `pagedjs` is pinned to 0.4.3, and `next.config.ts` points it at its prebuilt ES module build through a Turbopack `resolveAlias`.
- `cacheComponents` and `partialPrefetching` stay off: static export refuses them.
- `npm test` includes `tests/`, which read the build output in `out/`: run `npm run build` first.

## Rules

Topic rules live in `.claude/rules/`. Scoped rules load only when matching files are touched; unscoped ones load every session.

- `nextjs.md`: static export limits, no backend/analytics/cookies, App Router conventions. Always loaded.
- `git-and-workflow.md`: branches, commits, checks before calling work done. Always loaded.
- `react-components.md`: server vs client, hydration, hooks, accessibility. Scoped to `app/**/*.tsx`, `components/**/*.tsx`.
- `editor-components.md`: the import allow-list for editor components and the test that enforces it. Scoped to `components/editor/**`.
- `typescript.md`: strictness, schema-derived types, imports/exports, route types. Scoped to `**/*.ts`, `**/*.tsx`.
- `state-and-data.md`: Zustand stores and Zod validation. Scoped to `lib/**/*.ts`, store and schema files.
- `styling.md`: Tailwind v4 tokens, print and A4 preview. Scoped to CSS and `app/`/`components/` TSX.
- `testing.md`: test runner status and what needs tests. Scoped to test files and `lib/**/*.ts`.

## Personal overrides

Put personal instructions in `CLAUDE.local.md` and personal settings in `.claude/settings.local.json`. Both are gitignored.
