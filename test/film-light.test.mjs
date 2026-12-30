// "The film's color" as an accent has to read on every film: dark type on it, and its own type on the page.
import test from "node:test";
import assert from "node:assert/strict";
import { calmOf, filmLight } from "../src/services/poster-colors.js";

const luminance = (rgb) => { const [r, g, b] = rgb.split(", ").map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

test("every hue comes out equally bright", () => {
  for (let h = 0; h < 360; h += 5) for (const s of [37, 60]) {
    const l = luminance(filmLight(`${h} ${s}%`));
    assert.ok(Math.abs(l - 0.55) < 0.02, `${h} ${s}%: ${l}`);
  }
});
test("a grey or unread picture has no light", () => { assert.equal(filmLight(null), null); assert.equal(filmLight(undefined), null); });

test("Glasshouse eases a poster that's loud edge to edge, and leaves quiet or splashed ones alone", () => {
  assert.equal(calmOf([0, 1, 5]), 1);      // nearly black
  assert.equal(calmOf([20, 7, 78]), 1);    // pale, a little red
  assert.ok(calmOf([230, 26, 27]) < 0.75); // Suspiria
  assert.equal(calmOf([0, 64, 35]), 0.65); // Barbarian: the most it's ever eased
});
