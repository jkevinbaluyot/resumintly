import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const rootDir = join(import.meta.dirname, "..");
const netlifyPath = join(rootDir, "netlify.toml");
const outDir = join(rootDir, "out");

function readNetlifyToml() {
  assert.ok(existsSync(netlifyPath), "netlify.toml is missing");
  return readFileSync(netlifyPath, "utf8");
}

test("netlify.toml builds with npm run build and publishes out/", () => {
  const toml = readNetlifyToml();
  assert.match(toml, /^\[build\]$/m);
  assert.match(toml, /^\s*command\s*=\s*"npm run build"\s*$/m);
  assert.match(toml, /^\s*publish\s*=\s*"out\/?"\s*$/m);
});

test("netlify.toml skips the Next.js runtime so no functions are created", () => {
  const toml = readNetlifyToml();
  assert.match(toml, /^\[build\.environment\]$/m);
  assert.match(toml, /^\s*NETLIFY_NEXT_PLUGIN_SKIP\s*=\s*"true"\s*$/m);
});

test("netlify.toml configures no functions, edge functions or plugins", () => {
  const toml = readNetlifyToml();
  assert.doesNotMatch(toml, /^\s*\[+\s*(?:functions|edge_functions|plugins)\b/m);
  assert.doesNotMatch(toml, /^\s*(?:functions|edge_functions)\s*=/m);
});

test("Netlify reads the Node version from .nvmrc", () => {
  assert.equal(readFileSync(join(rootDir, ".nvmrc"), "utf8").trim(), "24");
});

test("build output has no server artifacts", () => {
  assert.ok(
    existsSync(outDir),
    "out/ is missing: run `npm run build` before `npm test`",
  );
  for (const path of ["_next/server", "server", ".netlify"]) {
    assert.ok(!existsSync(join(outDir, path)), `out/${path} should not exist`);
  }
  assert.ok(
    !existsSync(join(rootDir, ".netlify", "functions")),
    ".netlify/functions should not be created by the build",
  );
});

test(".netlify is not committed", () => {
  const tracked = execFileSync("git", ["ls-files", ".netlify"], {
    cwd: rootDir,
    encoding: "utf8",
  });
  assert.equal(tracked.trim(), "");
});
