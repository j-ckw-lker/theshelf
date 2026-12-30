// On deck: a film leaves once it's watched, whichever way the watch arrives, never for its age, and stays gone through sync.
import assert from "node:assert/strict";
import { createServer } from "vite";

const v = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
try {
  const { deckItem, lastWatchOf, liveDeck } = await v.ssrLoadModule("/src/data/deck.js");
  const { mergeDocs } = await v.ssrLoadModule("/src/data/merge.js");
  const { validateBackup } = await v.ssrLoadModule("/src/data/backup-data.js");
  const { copSlots } = await v.ssrLoadModule("/src/data/challenge.js");
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString("en-CA"); };
  const left = (item, views, { cop = {}, tmdb = 1 } = {}) =>
    liveDeck([item], new Map([["Heat|1995", { views, tmdb }]]), lastWatchOf(cop)).length === 1;
  const on = (added, extra) => ({ key: "Heat|1995", added, ...extra });

  assert.ok(left(on(day(2)), []), "never watched: stays");
  assert.ok(left(on(day(2)), [day(400), day(3)]), "on deck for a rewatch: older watches don't count");
  assert.ok(!left(on(day(2)), [day(400), day(1)]), "watched since: leaves");
  assert.ok(!left(on(day(2)), [day(2)]), "watched the day it went on deck: leaves");
  assert.ok(left(on(day(7)), []) && left(on(day(400)), [day(401)]), "never leaves for its age");
  assert.ok(!liveDeck([on(day(0))], new Map(), lastWatchOf({})).length, "no longer owned: leaves");

  // Put back on deck the day you watched it: that watch is already counted, the next one isn't.
  const again = deckItem("Heat|1995", day(0));
  assert.ok(left(again, [day(0)]));
  assert.ok(!left({ ...again, added: day(1), seen: day(1) }, [day(1), day(0)]));
  assert.deepEqual(deckItem("Heat|1995", day(5)), on(day(0)), "an older watch needs no note");

  // Ticked in the challenge, for a film you own.
  const slot = copSlots()[0];
  assert.ok(!left(on(day(2)), [], { cop: { [slot.id]: { date: day(0) } }, tmdb: slot.film.tmdb }));
  assert.ok(left(on(day(2)), [], { cop: { [slot.id]: { note: "x" } }, tmdb: slot.film.tmdb }), "a note isn't a watch");

  // The removal survives a sync with a device that still had it, and `seen` passes backup validation.
  const base = { deck: [on(day(2)), { key: "Ran|1985", added: day(1) }] };
  assert.deepEqual(mergeDocs(base, { deck: [base.deck[1]] }, base).deck.map((x) => x.key), ["Ran|1985"]);
  assert.deepEqual(validateBackup({ deck: [again] }).deck, [again]);
  console.log("\nOn deck checks passed");
} finally { await v.close(); }
