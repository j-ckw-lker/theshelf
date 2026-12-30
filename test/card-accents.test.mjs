// One accent for every look: whatever the card wears, its small labels have to stay readable, and a color that already reads isn't touched.
import test from "node:test";
import assert from "node:assert/strict";
import { CARD_ACCENTS, cardAccent, readable } from "../src/theme/card-accents.js";

const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
test("every card accent reads on light, dark and middling pages", () => {
  for (const [id] of CARD_ACCENTS) for (const bg of ["#000000", "#0E0D19", "#170A10", "#1b1915", "#FAFAF8", "#E9E2D5", "#F1EDE4"]) {
    const [hi, lo] = [lum(cardAccent(id, bg)), lum(bg)].sort((a, b) => b - a);
    assert.ok((hi + 0.05) / (lo + 0.05) >= 4.5, `${id} on ${bg}`);
  }
});
test("a readable accent is left alone; none, or one that's gone, means the look's own", () => {
  assert.equal(cardAccent("gold", "#000000"), "#edbb4f");
  assert.equal(cardAccent("", "#000000"), null);
  assert.equal(cardAccent("gone", "#000000"), null);
});
test("a look's own color is lifted to read on the marquee's black sign; anything not in hex is left as it is", () => {
  for (const c of ["#181A19", "#2947B8", "#17685c"]) assert.ok((lum(readable(c, "#0d0c0b")) + 0.05) / (lum("#0d0c0b") + 0.05) >= 4.5, c);
  assert.equal(readable("rgb(1, 2, 3)", "#0d0c0b"), "rgb(1, 2, 3)");
});
