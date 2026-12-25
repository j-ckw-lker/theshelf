// Tonight's pick: every film gets its turn, and using a filter never tilts what comes up once it's off.
import test from "node:test";
import assert from "node:assert/strict";
import { pickFrom, markShown } from "../src/data/picks.js";

const films = Array.from({ length: 200 }, (_, i) => ({ key: "f" + i, loved: i % 5 === 0 }));
const loved = films.filter((f) => f.loved);
const session = () => {
  let shown = [], n = 0;
  return (list, count) => Array.from({ length: count }, () => {
    const f = pickFrom(list, "2026-12-24", n++, shown);
    shown = markShown(shown, f.key);
    return f;
  });
};

test("every film comes up before any repeats", () => {
  assert.equal(new Set(session()(films, 200).map((f) => f.key)).size, 200);
});
test("a filter run dry doesn't bring its films back ahead of the rest", () => {
  const take = session();
  take(films, 100);
  take(loved, 60);   // more than there are, so they start over
  const next = take(films, 60);
  assert.equal(next.filter((f) => f.loved).length, 0, "films not shown yet still go first");
});
test("later rounds stay even and never repeat within half the pool", () => {
  const take = session();
  take(films, 200);
  const picks = take(films, 4000);
  const share = picks.filter((f) => f.loved).length / picks.length;
  assert.ok(share > 0.17 && share < 0.23, "loved share " + share);
  picks.forEach((f, i) => assert.ok(!picks.slice(Math.max(0, i - 99), i).includes(f), "repeat within 100"));
});
test("tiny pools: one film stays, two take turns, none gives null", () => {
  const two = session()(films.slice(0, 2), 6).map((f) => f.key);
  two.slice(1).forEach((k, i) => assert.notEqual(k, two[i]));
  assert.equal(session()(films.slice(0, 1), 3)[2].key, "f0");
  assert.equal(pickFrom([], "2026-12-24", 0, []), null);
});
