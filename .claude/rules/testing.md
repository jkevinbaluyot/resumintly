---
paths:
  - "**/*.test.ts"
  - "**/*.test.tsx"
  - "**/*.spec.ts"
  - "**/*.spec.tsx"
  - "lib/**/*.ts"
---

# Testing rules

## No runner yet

There is no test runner installed. It will be chosen in the "Deploy a static Next.js shell to Netlify" ticket.

- Until then, do not install a test runner or add a `test` script without asking.
- If a change needs a test and no runner exists, say so in your summary instead of skipping it silently.

## Once a runner exists

- Name test files `*.test.ts` / `*.test.tsx` and put them next to the file they test (`lib/format-date.ts` → `lib/format-date.test.ts`).
- These must have tests:
  - Zod schemas and persist `migrate` functions (valid input, invalid input, every old version).
  - Store actions.
  - Pure `lib/` helpers (date and text formatting, JSON import/export).
- Every bug fix comes with a regression test that fails without the fix.
- Test behaviour through public APIs and what the user sees, not internal state or implementation details.
- No snapshot-only tests. A snapshot may support explicit assertions, never replace them.
