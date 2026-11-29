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

- `npm test` runs `tests/**/*.test.ts`, `lib/**/*.test.ts`, `components/**/*.test.ts` and `scripts/**/*.test.ts`. Tests in `tests/` check the build output in `out/`, so run `npm run build && npm test`.
- Before calling work done, run only the tests the branch's changes select, not the full suite. The selection steps are in "Tests for the branch" in `git-and-workflow.md`.
- When adding the first test next to a source file in another folder (e.g. `components/`), widen the `test` glob in `package.json` so it runs.
- Component tests render with `react-dom/client` into a `jsdom` document and act as the user would (find controls by their text, `click()` them). Don't call a component as a plain function: it breaks as soon as it uses a hook. Node can't load `.tsx`, so compile the component once with `typescript` (see `components/landing/landing-import-button.test.ts`).

## Limits

`npm test` bounds every test file's process (`node --test` passes its flags to each one): `--max-old-space-size=2048` caps the V8 heap, `--import=./scripts/test-memory-limit.ts` kills the process past 3 GB of resident memory (which also catches memory outside the heap), and `--test-timeout=60000` fails a test after 60 s. A passing run peaks near 570 MB per process, and its slowest test takes about 12 s.

- Never remove these limits or raise them to make a failing or killed test pass. Find what grows or hangs instead. `tests/ci.test.ts` checks they stay in place.
  Why: without them, one runaway test file can use all the machine's memory and take the editor down with it.

## Conventions

- Name test files `*.test.ts` / `*.test.tsx` and put them next to the file they test (`lib/format-date.ts` → `lib/format-date.test.ts`).
- These must have tests:
  - Zod schemas and persist `migrate` functions (valid input, invalid input, every old version).
  - Store actions.
  - Pure `lib/` helpers (date and text formatting, JSON import/export).
- Every bug fix comes with a regression test that fails without the fix.
- Test behaviour through public APIs and what the user sees, not internal state or implementation details.
- No snapshot-only tests. A snapshot may support explicit assertions, never replace them.
- Don't rely on a test's trailing `await unmount()` for cleanup. `components/test-dom.ts` registers an `afterEach` that unmounts every `render()` a test leaves mounted; a test file that mounts React roots another way needs its own `afterEach` that unmounts them.
  Why: a failed assertion skips the trailing `unmount()`, and later tests that find the stale tree fail too. One such run once grew to ~28 GB and the OS killed the editor.
- Render a component that calls `useRouter()` inside `AppRouterContext.Provider` with a fake router (as `components/builder/builder-frame.test.ts` does), and mock `push` before rendering.
  Why: without the provider `useRouter()` throws "invariant expected app router to be mounted", and it hands out a copy of the router, so a later mock is never called.
- Compare DOM nodes by identity with a message (`assert.ok(document.activeElement === input, "focus is on Company")`), never with `assert.equal` or `assert.deepEqual`.
  Why: when those fail, they print a diff of both jsdom nodes that exceeds the 3 GB memory guard and kills the test process, hiding the real failure.
- Find drag handles by their full name ("Drag Languages", "Drag TypeScript in Languages"), never by counting `button[aria-label^="Drag "]` in a card.
  Why: nested sortable lists add "Drag " handles inside rows, which broke these counts in the bullets and skill chip reorders.
