# Resumaker Clone

Resumintly is a resume builder. The app is a fully static [Next.js](https://nextjs.org)
export: `next build` writes plain HTML, CSS and JS to `out/`, and Netlify serves those
files. There is no server and there are no Netlify functions.

## Static-only rules

`next.config.ts` sets `output: "export"`, so `npm run build` fails if any route needs a
server. When adding pages or features, don't use:

- request-time APIs such as `cookies()` and `headers()`
- server actions
- dynamic routes without `generateStaticParams`
- the default `next/image` loader (use a plain `<img>` or a custom loader)

Everything must be renderable at build time; anything dynamic happens in the browser.

## Local setup

Requires Node 24 (pinned in `.nvmrc`).

```bash
nvm use
npm ci
npm run dev   # http://localhost:3000
```

## Commands

| Command             | What it does                                         |
| ------------------- | ---------------------------------------------------- |
| `npm run dev`       | Start the dev server                                 |
| `npm run build`     | Build the static export into `out/`                  |
| `npm start`         | Serve the built `out/` folder locally (build first)  |
| `npm run lint`      | Run ESLint                                           |
| `npm run typecheck` | Generate Next.js route types, then run `tsc --noEmit` |
| `npm test`          | Run the tests in `tests/` with `node --test`          |

The tests check the build output in `out/`, so build first:

```bash
npm run build && npm test
```

To preview the static site locally, run `npm run build && npm start`. It serves `out/`
with `npx serve`, since `next start` does not work with a static export.

## Project layout

- `app/` – pages (`/`, `/builder` and `/privacy`) and the root layout
- `tests/` – `node:test` tests for the config, CI, Netlify setup and build output
- `netlify.toml` – Netlify build settings
- `.github/workflows/ci.yml` – CI workflow

## CI

GitHub Actions runs on every pull request and on pushes to `main`: `npm ci`, then
`npm run lint`, `npm run typecheck`, `npm run build` and `npm test`, on the Node version
from `.nvmrc`. To block merging until CI passes, mark the `check` job as a required
status check in the repository's branch protection settings on GitHub.

## Deploys

Netlify builds `main` for production and every pull request as a deploy preview.
`netlify.toml` sets:

- build command `npm run build`, publish directory `out`
- `NETLIFY_NEXT_PLUGIN_SKIP = "true"`, so Netlify does not add its Next.js runtime,
  which would turn the app into functions

Netlify takes the Node version from `.nvmrc`. After a deploy, the deploy log should show
0 functions and no `@netlify/plugin-nextjs`.

Creating the Netlify site, linking it to this repository and enabling deploy previews
are done in the Netlify UI.

`/builder` is served with `<meta name="robots" content="noindex, follow">`, so search
engines don't index it but still follow its links. The build also writes `sitemap.xml`
(listing `/` and `/privacy`) and a `robots.txt` that allows every path and points to the sitemap.

## Working with Claude

This repo is built with [Claude Code](https://claude.com/claude-code). Project context, stack and commands are in [CLAUDE.md](CLAUDE.md).

- Topic rules live in [.claude/rules/](.claude/rules/). Rules without `paths:` frontmatter load every session; rules with `paths:` load only when matching files are touched.
- Shared permissions are in [.claude/settings.json](.claude/settings.json).
- Personal overrides go in `CLAUDE.local.md` and `.claude/settings.local.json` (both gitignored).
- Run `/memory` in Claude Code to see which instruction files are loaded.
