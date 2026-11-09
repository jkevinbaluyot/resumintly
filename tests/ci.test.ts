import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const rootDir = join(import.meta.dirname, "..");
const workflowPath = join(rootDir, ".github", "workflows", "ci.yml");

const checks = ["lint", "typecheck", "build", "test"];

test("package.json defines lint, typecheck and test scripts", () => {
  const pkg = JSON.parse(readFileSync(join(rootDir, "package.json"), "utf8"));
  for (const script of ["lint", "typecheck", "test"]) {
    assert.ok(pkg.scripts?.[script], `package.json has no "${script}" script`);
  }
});

// The value of `--flag=<n>` in the test script, or undefined when it is missing.
const testScriptFlag = (flag: string) => {
  const pkg = JSON.parse(readFileSync(join(rootDir, "package.json"), "utf8"));
  const value = String(pkg.scripts?.test ?? "").match(new RegExp(`(?:^|\\s)--${flag}=(\\d+)(?:\\s|$)`))?.[1];
  return value === undefined ? undefined : Number(value);
};

// node --test passes its own flags to the process it runs each test file in, so these bound every file.
test("the test script caps each test process's heap at 2 GB at most", () => {
  const megabytes = testScriptFlag("max-old-space-size");
  assert.ok(megabytes !== undefined, "the test script sets no --max-old-space-size");
  assert.ok(megabytes > 0 && megabytes <= 2048, `the test script's heap cap is ${megabytes} MB`);
});

// The heap cap misses memory outside the V8 heap, such as the typed arrays node:assert builds to diff two DOM nodes.
test("the test script kills a test process whose memory passes 3 GB", async () => {
  const pkg = JSON.parse(readFileSync(join(rootDir, "package.json"), "utf8"));
  assert.match(String(pkg.scripts?.test), /(?:^|\s)--import=\.\/scripts\/test-memory-limit\.ts(?:\s|$)/);
  const { TEST_RSS_LIMIT_MB } = await import("../scripts/test-memory-limit.ts");
  assert.ok(TEST_RSS_LIMIT_MB > 0 && TEST_RSS_LIMIT_MB <= 3072, `the test RSS limit is ${TEST_RSS_LIMIT_MB} MB`);
});

test("the test script fails a test that runs past 60 seconds", () => {
  const milliseconds = testScriptFlag("test-timeout");
  assert.ok(milliseconds !== undefined, "the test script sets no --test-timeout");
  assert.ok(milliseconds > 0 && milliseconds <= 60_000, `the test script's timeout is ${milliseconds} ms`);
});

test("CI workflow runs on pull requests", () => {
  assert.ok(existsSync(workflowPath), ".github/workflows/ci.yml is missing");
  const workflow = readFileSync(workflowPath, "utf8");
  assert.match(workflow, /^on:\s*\n(?:\s+.*\n)*?\s+pull_request:/m);
});

test("CI workflow installs deps and runs lint, type-check, build and tests", () => {
  const workflow = readFileSync(workflowPath, "utf8");
  assert.match(workflow, /run: npm ci\b/);
  for (const script of checks) {
    assert.match(
      workflow,
      new RegExp(`run: npm (?:run )?${script}\\s*$`, "m"),
      `ci.yml does not run \`npm run ${script}\``,
    );
  }
});
