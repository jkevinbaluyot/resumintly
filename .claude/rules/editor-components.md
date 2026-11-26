---
paths:
  - "components/editor/**"
---

# Editor component rules

- In `components/editor/*.tsx`, import only `react`, `lucide-react`, `@/components/editor/editor-*`, `@/lib/editor-fixture` and `@/lib/unique-names`. Re-export anything else they need (schema types, constants) from `lib/editor-fixture.ts`. Run `components/editor/editor-header-card.test.ts` after any change in this folder.
  Why: that test holds the allow-list for every editor component, so the usual branch test selection misses it when another card changes.
