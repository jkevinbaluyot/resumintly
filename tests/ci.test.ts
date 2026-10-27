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
