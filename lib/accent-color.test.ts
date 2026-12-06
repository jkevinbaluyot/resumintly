import { test } from "node:test";
import assert from "node:assert/strict";
import { ACCENT_LOW_CONTRAST, accentContrastWarning, isHexColor } from "./accent-color.ts";

for (const text of ["#1F3A5F", "#1f3a5f", "#000000", "#FfFf00"]) {
  test(`isHexColor(${JSON.stringify(text)}) is true`, () => {
    assert.equal(isHexColor(text), true);
  });
}

for (const text of ["", "#", "#12ab", "#1F3A5", "1F3A5F", "#1F3A5G", "#1F3A5F0", " #1F3A5F", "#1F3A5F ", "#FFF"]) {
  test(`isHexColor(${JSON.stringify(text)}) is false`, () => {
    assert.equal(isHexColor(text), false);
  });
}

for (const hex of ["#FFFF00", "#ffff00", "#FFFFFF", "#777777"]) {
  test(`accentContrastWarning(${JSON.stringify(hex)}) warns of low contrast on white`, () => {
    assert.equal(accentContrastWarning(hex), ACCENT_LOW_CONTRAST);
  });
}

for (const text of ["#1F3A5F", "#000000", "#767676", "#12ab", ""]) {
  test(`accentContrastWarning(${JSON.stringify(text)}) gives no warning`, () => {
    assert.equal(accentContrastWarning(text), undefined);
  });
}
