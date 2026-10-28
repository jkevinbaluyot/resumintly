# Git and workflow rules

## Branches and commits

- Branch names: `<id>-<slug>` for tracked tickets (no `ticket/` prefix), otherwise `feat/<slug>` or `fix/<slug>`. Never commit straight to `main`.
- Use Conventional Commits: `feat:`, `fix:`, `docs:`, `chore:`, `test:`, `refactor:`, with an optional scope (`docs(claude): ...`).
- Write the subject in the imperative ("add", not "added"), 72 characters or fewer.
- One logical change per commit. Don't mix refactors or formatting with a feature or fix.

## Before saying a task is done

Run these and fix what fails:

- `npm run lint`
- `npx tsc --noEmit`
- The tests, once a test runner exists (see `testing.md`).
- `npm run build` as well, for changes that touch routes, `next.config.ts` or other config. It catches static export violations (see `nextjs.md`).

## Never

- Never commit `.env*`, `.claude/settings.local.json` or `CLAUDE.local.md`. They hold local or secret settings.
- Never push or force-push unless the user asks.
- Never edit `AGENTS.md` by hand. `next dev` writes and re-adds it.
