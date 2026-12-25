// "The film's color" as an accent has to read on every film: dark type on it, and its own type on the page.
import test from "node:test";
import assert from "node:assert/strict";
import { filmLight } from "../src/services/poster-colors.js";

const luminance = (rgb) => { const [r, g, b] = rgb.split(", ").map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

test("every hue comes out equally bright", () => {
  for (let h = 0; h < 360; h += 5) for (const s of [37, 60]) {
    const l = luminance(filmLight(`${h} ${s}%`));
    assert.ok(Math.abs(l - 0.55) < 0.02, `${h} ${s}%: ${l}`);
  }
});
test("a grey or unread picture has no light", () => { assert.equal(filmLight(null), null); assert.equal(filmLight(undefined), null); });
