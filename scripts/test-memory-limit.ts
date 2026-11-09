// Loaded by `npm test` through --import, which node --test passes to the process of every test
// file. A passing run peaks near 570 MB per process; see "Limits" in .claude/rules/testing.md.
import { guardMemory } from "./memory-guard.ts";

/** The resident memory, in MB, past which a test process is killed. */
export const TEST_RSS_LIMIT_MB = 3072;

guardMemory(TEST_RSS_LIMIT_MB);
