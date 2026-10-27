import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import nextConfig from "../next.config.ts";

const outDir = join(import.meta.dirname, "..", "out");

test("next.config enforces static export", () => {
  assert.equal(nextConfig.output, "export");
});

test("build writes static HTML to out/", () => {
  assert.ok(
    existsSync(outDir),
    "out/ is missing: run `npm run build` before `npm test`",
  );
  assert.ok(existsSync(join(outDir, "index.html")), "out/index.html is missing");
});
