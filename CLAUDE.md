@AGENTS.md

# Resumaker

A Resumake clone: a static, client-only resume builder with a form editor, a live A4 preview and PDF export. Resume data stays in the browser. The site is a static export served by Netlify static hosting, with no server or backend (details in `.claude/rules/nextjs.md`).

## Stack

Installed (`package.json`):

- Next.js 16.4.3 (App Router), React 19.3.0, React DOM 19.3.0
- TypeScript 5, `"strict": true`, `@/*` path alias to the repo root
- Tailwind CSS v4, loaded through `@tailwindcss/turbopack`
- ESLint 9 with `eslint-config-next` 16.4.3 (`eslint.config.mjs`)

Planned, not installed yet:

- Zustand (state, persisted to localStorage)
- Zod (validation at boundaries)
- A test runner, chosen in the "Deploy a static Next.js shell to Netlify" ticket

`next.config.ts` currently sets `cacheComponents`, `partialPrefetching`, `experimental.agentFeedback` and a Turbopack CSS rule for Tailwind. It does not set `output: 'export'` yet; that arrives with the deploy ticket.

## Folder layout

- `app/`: routes and root layout (`layout.tsx`, `page.tsx`, `globals.css`, `favicon.ico`)
- `public/`: static assets
- `components/`: shared UI (to be created)
- `lib/`: non-UI logic, helpers, types, schemas (to be created)
- `.claude/`: shared Claude settings (`settings.json`) and rules (`rules/`)
- Root config: `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`

## Commands

| Task        | Command            | Runs         |
| ----------- | ------------------ | ------------ |
| Dev server  | `npm run dev`      | `next dev`   |
| Build       | `npm run build`    | `next build` |
| Serve build | `npm run start`    | `next start` |
| Lint        | `npm run lint`     | `eslint`     |
| Type-check  | `npx tsc --noEmit` | (no script)  |
| Test        | none yet           | no test runner is installed |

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
