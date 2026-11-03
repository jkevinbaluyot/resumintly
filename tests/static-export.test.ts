import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import nextConfig from "../next.config.ts";

const outDir = join(import.meta.dirname, "..", "out");

test("next.config enforces static export", () => {
  assert.equal(nextConfig.output, "export");
});

// Without the alias the build still passes, but the builder crashes when it loads Paged.js.
test("next.config points pagedjs at its ES module build", () => {
  const alias = nextConfig.turbopack?.resolveAlias?.pagedjs;
  assert.equal(alias, "./node_modules/pagedjs/dist/paged.esm.js");
  assert.ok(existsSync(join(import.meta.dirname, "..", alias)), `${alias} is missing`);
});

test("build writes static HTML to out/", () => {
  assert.ok(
    existsSync(outDir),
    "out/ is missing: run `npm run build` before `npm test`",
  );
  assert.ok(existsSync(join(outDir, "index.html")), "out/index.html is missing");
});
