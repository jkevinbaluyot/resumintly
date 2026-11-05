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

test("netlify.toml sends a CSP that keeps data on this origin", () => {
  const toml = readNetlifyToml();
  assert.match(toml, /^\[\[headers\]\]$/m);
  assert.match(toml, /^\s*for\s*=\s*"\/\*"\s*$/m);
  const csp = toml.match(/^\s*Content-Security-Policy\s*=\s*"([^"]*)"\s*$/m)?.[1];
  assert.ok(csp, "Content-Security-Policy header is missing");
  const directives = new Map(
    csp.split(";").map((directive) => {
      const [name, ...sources] = directive.trim().split(/\s+/);
      return [name, sources] as const;
    }),
  );
  assert.deepEqual(directives.get("default-src"), ["'self'"]);
  assert.deepEqual(directives.get("connect-src"), ["'self'"]);
  assert.deepEqual(directives.get("object-src"), ["'none'"]);
  assert.deepEqual(directives.get("frame-ancestors"), ["'none'"]);
  for (const [name, sources] of directives) {
    for (const source of sources) {
      assert.match(
        source,
        /^(?:'self'|'none'|'unsafe-inline'|data:|blob:)$/,
        `${name} allows ${source}: only same-origin sources are allowed`,
      );
    }
  }
  assert.match(toml, /^\s*X-Content-Type-Options\s*=\s*"nosniff"\s*$/m);
  assert.match(toml, /^\s*Referrer-Policy\s*=\s*"no-referrer"\s*$/m);
});

// A tag that loads something from another origin. A canonical <link> only names a URL and loads nothing.
const externalLoad = /<(?:script|img|link\b(?![^>]*\srel="canonical"))\b[^>]*\b(?:src|href)="(?:https?:)?\/\//;

test("the other-origin check exempts canonical links only", () => {
  assert.doesNotMatch('<link rel="canonical" href="https://example.com/"/>', externalLoad);
  assert.doesNotMatch('<link href="https://example.com/" rel="canonical"/>', externalLoad);
  for (const tag of [
    '<link rel="stylesheet" href="https://example.com/a.css"/>',
    '<link data-rel="canonical" href="https://example.com/"/>',
    '<link rel="preload" href="//example.com/a.woff2"/>',
    '<script src="https://example.com/a.js"></script>',
    '<img src="https://example.com/a.png"/>',
  ]) {
    assert.match(tag, externalLoad);
  }
});

test("built pages load nothing from other origins", () => {
  assert.ok(
    existsSync(outDir),
    "out/ is missing: run `npm run build` before `npm test`",
  );
  const html = readFileSync(join(outDir, "builder.html"), "utf8");
  assert.doesNotMatch(html, externalLoad);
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
