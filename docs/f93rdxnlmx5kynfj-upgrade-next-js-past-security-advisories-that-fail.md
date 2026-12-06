---
ticket: f93rdxnlmx5kynfj
branch: f93rdxnlmx5kynfj-upgrade-next-js-past-security-advisories-that-fail
base: main
---

# Upgrade Next.js past the security advisories that fail the build

## What changed

`next` and `eslint-config-next` moved from 16.4.3 to 16.4.6, both still pinned to exact versions. `npm audit` no longer lists `next`, and `next build` no longer stops with `SecurityFatalError` on a clean build. Two builds in a row from an empty `.next/` and `out/` both exit 0, with no advisory output.

## Why it's built this way

- 16.4.5 is the release with the security fixes for every advisory on `<=16.4.4`. 16.4.6 was the newest 16.4 patch when this was picked up, and it adds only backports.
- 16.5.0 had just come out as a minor release. It was skipped because the ticket asked for a patch release.
- The 16.4.4 to 16.4.6 release notes say nothing about `output: 'export'`, Turbopack `resolveAlias` or the agent files. `next.config.ts` is unchanged.
- `next dev` on 16.4.6 left `AGENTS.md` unchanged, so it isn't part of this branch.

## Key files

- `package.json`: the exact `next` and `eslint-config-next` pins.

## Watch out for

- `npm audit` still reports advisories for dev and tooling dependencies: `cross-spawn` (critical), `minimatch` and `typescript-eslint`. Nothing gates on them now. A later step that fails on `npm audit` as a whole would need them fixed first.
- Next.js's build-time advisory check comes back whenever a new advisory covers the pinned version. The fix then is another patch bump, not a retry wrapper.
- The manual check from the ticket's test plan was not run here: open `/builder` in the exported site, edit, export a PDF.
