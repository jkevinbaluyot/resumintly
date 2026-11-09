---
paths:
  - "**/*.test.ts"
  - "**/*.test.tsx"
  - "**/*.spec.ts"
  - "**/*.spec.tsx"
  - "lib/**/*.ts"
---

# Testing rules

## Runner

Tests use Node's built-in runner (`node:test` with `node:assert/strict`), run by `npm test` on Node 24, which loads `.ts` files directly. Don't add Jest, Vitest or another runner without asking.

- `npm test` runs `tests/**/*.test.ts`, `lib/**/*.test.ts` and `components/**/*.test.ts`. Tests in `tests/` check the build output in `out/`, so run `npm run build && npm test`.
- Before calling work done, run only the tests the branch's changes select, not the full suite. The selection steps are in "Tests for the branch" in `git-and-workflow.md`.
- When adding the first test next to a source file in another folder (e.g. `components/`), widen the `test` glob in `package.json` so it runs.
- Component tests render with `react-dom/client` into a `jsdom` document and act as the user would (find controls by their text, `click()` them). Don't call a component as a plain function: it breaks as soon as it uses a hook. Node can't load `.tsx`, so compile the component once with `typescript` (see `components/landing/landing-import-button.test.ts`).

## Conventions

- Name test files `*.test.ts` / `*.test.tsx` and put them next to the file they test (`lib/format-date.ts` → `lib/format-date.test.ts`).
- These must have tests:
  - Zod schemas and persist `migrate` functions (valid input, invalid input, every old version).
  - Store actions.
  - Pure `lib/` helpers (date and text formatting, JSON import/export).
- Every bug fix comes with a regression test that fails without the fix.
- Test behaviour through public APIs and what the user sees, not internal state or implementation details.
- No snapshot-only tests. A snapshot may support explicit assertions, never replace them.
- Render a component that calls `useRouter()` inside `AppRouterContext.Provider` with a fake router (as `components/builder/builder-frame.test.ts` does), and mock `push` before rendering.
  Why: without the provider `useRouter()` throws "invariant expected app router to be mounted", and it hands out a copy of the router, so a later mock is never called.
