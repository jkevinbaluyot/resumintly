import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const outDir = join(import.meta.dirname, "..", "out");
const chunksDir = join(outDir, "_next", "static", "chunks");

// The class Paged.js gives its pages area; only Paged.js's own code has it.
const pagedJsMarker = "pagedjs_pages";

// The prefix dnd-kit gives the id of its drag instructions; only dnd-kit's own code has it.
const dndKitMarker = "DndDescribedBy";

// The local scripts out/<file> loads, by their path under out/.
const scriptsOf = (file: string) => {
  const html = readFileSync(join(outDir, file), "utf8");
  const sources = [...html.matchAll(/<script\b[^>]*\bsrc="(\/[^"]+\.js)"/g)].map(([, src]) => src);
  assert.ok(sources.length > 0, `out/${file} loads no scripts`);
  return sources;
};

const scriptText = (src: string) => readFileSync(join(outDir, src), "utf8");

// So the check below can't pass just because the marker or the chunks are wrong.
test("the build has a chunk with Paged.js in it", () => {
  const chunks = readdirSync(chunksDir, { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".js"));
  assert.ok(
    chunks.some((file) => readFileSync(join(chunksDir, file), "utf8").includes(pagedJsMarker)),
    `no chunk in out/_next/static/chunks contains "${pagedJsMarker}"`,
  );
});

test("the landing page bundle does not include Paged.js", () => {
  for (const src of scriptsOf("index.html")) {
    assert.ok(!scriptText(src).includes(pagedJsMarker), `${src}, loaded by out/index.html, includes Paged.js`);
  }
});

// So the check below can't pass just because the marker or the chunks are wrong.
test("the build has a chunk with dnd-kit in it", () => {
  const chunks = readdirSync(chunksDir, { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".js"));
  assert.ok(
    chunks.some((file) => readFileSync(join(chunksDir, file), "utf8").includes(dndKitMarker)),
    `no chunk in out/_next/static/chunks contains "${dndKitMarker}"`,
  );
});

test("the landing page bundle does not include dnd-kit", () => {
  for (const src of scriptsOf("index.html")) {
    assert.ok(!scriptText(src).includes(dndKitMarker), `${src}, loaded by out/index.html, includes dnd-kit`);
  }
});
