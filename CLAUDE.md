@AGENTS.md

# Resumintly

A Resumake clone: a static, client-only resume builder with a form editor, a live A4 preview and PDF export. Resume data stays in the browser. The site is a static export served by Netlify static hosting, with no server or backend (details in `.claude/rules/nextjs.md`).

## Stack

Installed (`package.json`):

- Next.js 16.4.3 (App Router), React 19.3.0, React DOM 19.3.0
- TypeScript 5, `"strict": true`, `@/*` path alias to the repo root
- Tailwind CSS v4, loaded through `@tailwindcss/turbopack`
- ESLint 9 with `eslint-config-next` 16.4.3 (`eslint.config.mjs`)
- Zod 4 (validation at boundaries; the resume schema is `lib/resume-schema.ts`)
- Zustand 5 (the resume store, `lib/resume-store.ts`, autosaved to localStorage by `lib/resume-storage.ts`)
- Paged.js 0.4.3, pinned (`pagedjs`; splits the builder preview into A4 sheets in `components/builder/builder-paged-preview.tsx`)

`next.config.ts` sets `output: 'export'`, `experimental.agentFeedback`, a Turbopack CSS rule for Tailwind and a Turbopack `resolveAlias` pointing `pagedjs` at its prebuilt ES module build. `cacheComponents` and `partialPrefetching` are off: static export refuses them.

Tests use Node's built-in runner (`node:test`); component tests render into `jsdom` (dev dependency). CI (`.github/workflows/ci.yml`) runs lint, type-check, build and tests on every PR; Netlify deploys `out/` using `netlify.toml`.

## Folder layout

- `app/`: routes and root layout (`layout.tsx`, `page.tsx`, `globals.css`, `favicon.ico`, `sitemap.ts`, `robots.ts`)
- `public/`: static assets
- `components/`: shared UI (the resume store provider and hooks live in `resume-store-provider.tsx`), grouped by area: `builder/` for the builder screen, `site/` for the site header and footer
- `lib/`: non-UI logic, helpers, types, schemas, with co-located `*.test.ts` tests
- `tests/`: `node:test` tests for the config, CI, Netlify setup and build output
- `.claude/`: shared Claude settings (`settings.json`) and rules (`rules/`)
- Root config: `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `netlify.toml`, `.nvmrc` (Node 24)

## Commands

| Task        | Command             | Runs                                  |
| ----------- | ------------------- | ------------------------------------- |
| Dev server  | `npm run dev`       | `next dev`                            |
| Build       | `npm run build`     | `next build` (writes `out/`)          |
| Serve build | `npm start`         | `npx serve@latest out`                |
| Lint        | `npm run lint`      | `eslint`                              |
| Type-check  | `npm run typecheck` | `next typegen && tsc --noEmit`        |
| Test        | `npm test`          | `node --test "tests/**/*.test.ts" "lib/**/*.test.ts" "components/**/*.test.ts"` (build first: `tests/` read `out/`) |

## Rules

Topic rules live in `.claude/rules/`. Scoped rules load only when matching files are touched; unscoped ones load every session.

- `nextjs.md`: static export limits, no backend/analytics/cookies, App Router conventions. Always loaded.
- `git-and-workflow.md`: branches, commits, checks before calling work done. Always loaded.
- `react-components.md`: server vs client, hydration, hooks, accessibility. Scoped to `app/**/*.tsx`, `components/**/*.tsx`.
- `typescript.md`: strictness, schema-derived types, imports/exports, route types. Scoped to `**/*.ts`, `**/*.tsx`.
- `state-and-data.md`: Zustand stores and Zod validation. Scoped to `lib/**/*.ts`, store and schema files.
- `styling.md`: Tailwind v4 tokens, print and A4 preview. Scoped to CSS and `app/`/`components/` TSX.
- `testing.md`: test runner status and what needs tests. Scoped to test files and `lib/**/*.ts`.

## Personal overrides

Put personal instructions in `CLAUDE.local.md` and personal settings in `.claude/settings.local.json`. Both are gitignored.
