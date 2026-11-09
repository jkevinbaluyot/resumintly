import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const guardUrl = pathToFileURL(join(import.meta.dirname, "memory-guard.ts")).href;

// Runs `body` in a fresh Node process that first guards its memory at `limitMb`.
const runGuarded = (limitMb: number, body: string) =>
  spawnSync(
    process.execPath,
    ["--input-type=module", "-e", `import { guardMemory } from ${JSON.stringify(guardUrl)}; guardMemory(${limitMb}); ${body}`],
    { encoding: "utf8", timeout: 60_000 },
  );

test("a process that fills memory outside the V8 heap in a synchronous loop is killed past its limit", () => {
  // Typed arrays live outside the V8 heap, so --max-old-space-size never stops this loop. It never
  // yields, spins 20 ms per 16 MB (about 2 s in all, as a runaway test grows over seconds) and stops
  // itself at 1.5 GB, so a broken guard fails the test instead of filling the machine.
  const result = runGuarded(
    300,
    [
      "const kept = [];",
      "for (let i = 0; i < 96; i += 1) {",
      "  kept.push(new Uint8Array(16 * 2 ** 20).fill(1));",
      "  const until = Date.now() + 20; while (Date.now() < until);",
      "}",
      "console.log('not killed');",
    ].join("\n"),
  );
  assert.equal(result.signal, "SIGKILL", `the process ended with ${result.status ?? result.signal}: ${result.stdout}`);
  assert.doesNotMatch(result.stdout, /not killed/);
  assert.match(result.stderr, /memory guard: .* uses \d+ MB, past its 300 MB limit; killing it\./);
});

test("a process under its limit runs to the end and exits on its own", () => {
  const result = runGuarded(2048, "console.log('done');");
  assert.equal(result.signal, null);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), "done");
});
