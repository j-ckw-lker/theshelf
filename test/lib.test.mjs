import test from "node:test";
import assert from "node:assert/strict";
import { dealt, fmtDate } from "../src/lib.js";

test("dealt: every film leads once before any comes back, whatever the count", () => {
  for (const n of [0, 1, 7, 15, 40, 191]) {
    const films = [...Array(n).keys()], turns = Math.floor(n / 15), led = [];
    for (let t = 0; t < turns; t++) led.push(...dealt(films, 99, t, 15).slice(0, 15));
    assert.equal(new Set(led).size, turns * 15);
    assert.deepEqual([...dealt(films, 99, 3, 15)].sort((a, b) => a - b), films);   // the wall still gets all of them
  }
  assert.notDeepEqual(dealt([...Array(40).keys()], 1, 0, 15), dealt([...Array(40).keys()], 2, 0, 15));
});

test("fmtDate: a date that isn't one gets a label, not a crash", () => {
  assert.match(fmtDate("2026-12-19"), /19/);
  for (const bad of ["2026-13-45", "soon", "", undefined]) assert.equal(fmtDate(bad), "Unknown date");
});
