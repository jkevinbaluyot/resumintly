import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const readme = readFileSync(join(import.meta.dirname, "..", "README.md"), "utf8");

test("README documents setup, lint, type-check and test commands", () => {
  for (const command of ["npm ci", "npm run lint", "npm run typecheck", "npm test"]) {
    assert.ok(readme.includes(command), `README does not mention \`${command}\``);
  }
});

test("README documents Netlify deploys", () => {
  assert.match(readme, /Netlify/);
  assert.match(readme, /netlify\.toml/);
});

test("README no longer has the create-next-app Vercel boilerplate", () => {
  assert.doesNotMatch(readme, /Vercel/i, "README still mentions Vercel");
});
