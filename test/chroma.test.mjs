import test from "node:test";
import assert from "node:assert/strict";
import { CHROMA_DEFAULT, chromaPalette, chromaStyle } from "../src/theme/chroma-palette.js";

const luminance = hex => {
  const c = hex.match(/\w{2}/g).map(x => parseInt(x, 16) / 255)
    .map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  return c[0] * .2126 + c[1] * .7152 + c[2] * .0722;
};
const contrast = (a, b) => {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
};
test("Chroma handles missing, uncolored and malformed artwork without changing the default", () => {
  for (const v of [null, undefined, [], [0, 0, 50], [30, 5, 30], [NaN, 40, 30], [30, Infinity, 40], [30, 40]]) {
    assert.equal(chromaPalette(v), CHROMA_DEFAULT);
  }
  assert.equal(chromaStyle(null), undefined);
});
test("Chroma follows the read hue and derives only local style variables", () => {
  const amber = chromaPalette([30, 45, 40]), blue = chromaPalette([220, 52, 47]);
  assert.notEqual(amber.accent, blue.accent);
  assert.notEqual(amber.ambient, blue.ambient);
  assert.deepEqual(chromaPalette([390, 45, 90]), amber);
  assert.deepEqual(chromaStyle(amber), {
    "--chroma-ink": amber.accent, "--chroma-rgb": amber.rgb, "--chroma-field": amber.field,
    "--chroma-ambient": amber.ambient, "--chroma-surface": amber.surface,
  });
});
test("Chroma readable ink and action contrast across the full artwork hue wheel", () => {
  const shell = "#14171b", surface = "#20262b", ink = "#eaf1ef";
  for (let hue = 0; hue < 360; hue++) {
    for (const strength of [6, 20, 100]) {
      const p = chromaPalette([hue, strength, 50]);
      for (const bg of [shell, surface, p.ambient, p.field, p.surface]) {
        assert.ok(contrast(p.accent, bg) >= 4.5, `accent contrast at ${hue}, ${strength} on ${bg}`);
      }
      for (const bg of [p.ambient, p.field, p.surface]) assert.ok(contrast(ink, bg) >= 4.5, `ink contrast at ${hue}, ${strength} on ${bg}`);
    }
  }
  assert.ok(contrast(CHROMA_DEFAULT.accent, shell) >= 4.5);
});
