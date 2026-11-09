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
- The tests for this branch's changes only (see "Tests for the branch" below). CI runs the full suite on every push.
- `npm run build` as well, for changes that touch routes, `next.config.ts` or other config. It catches static export violations (see `nextjs.md`).

Lint and typecheck always cover the whole project: type errors spread across files.

### Tests for the branch

1. Find the base branch, in this order:
   - the base of the branch's open PR: `gh pr view --json baseRefName`;
   - otherwise the nearest local branch it was cut from: the other local branch whose tip is an ancestor of `HEAD` (`git merge-base --is-ancestor <branch> HEAD`) with the fewest commits to `HEAD` (`git rev-list --count <branch>..HEAD`);
   - otherwise `main`.
2. Changed files: `git diff --name-only $(git merge-base <base> HEAD)`, plus untracked files (`git ls-files --others --exclude-standard`).
3. Select tests:
   - the co-located test of each changed source file (`foo.tsx` → `foo.test.ts`);
   - every changed test file;
   - tests that directly import a changed file (grep for its module path).
4. Run them with `node --test <files>`.
5. Run `npm run build` and the build-output tests in `tests/` only when the branch touches `next.config.ts`, `package.json`, `app/` routes, `netlify.toml`, `README.md` or `.github/`.
6. Run the full `npm test` instead when a changed `.ts`/`.tsx` source file selects no test, or when the test setup changes (the `test` script, `tsconfig.json`, a shared test helper).
7. Report it in one line, e.g. `Tests: diffed against 1234-foo; ran builder-frame.test.ts`.

## Never

- Never commit `.env*`, `.claude/settings.local.json` or `CLAUDE.local.md`. They hold local or secret settings.
- Never push or force-push unless the user asks.
- Never edit `AGENTS.md` by hand. `next dev` writes and re-adds it.
