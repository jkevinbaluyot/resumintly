import { test } from "node:test";
import assert from "node:assert/strict";
import { previewZoom } from "./preview-zoom.ts";

for (const [width, zoom] of [
  [266, 33],
  [342, 43],
  [600, 75],
  [603, 75],
  [604, 76],
  [3, 1],
  [794, 76],
  [1600, 76],
  [0, 76],
  [-10, 76],
  [Number.NaN, 76],
  [Number.POSITIVE_INFINITY, 76],
] as const) {
  test(`previewZoom(${width}) is ${zoom}`, () => {
    assert.equal(previewZoom(width), zoom);
  });
}

test("an A4 sheet at the zoom fits the width it was given", () => {
  for (let width = 8; width < 700; width += 1) {
    assert.ok((210 / 25.4) * 96 * (previewZoom(width) / 100) <= width, `the sheet overflows ${width}px`);
  }
});
