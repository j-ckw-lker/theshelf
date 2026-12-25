// Scanned discs: what shops call them -> the film to look for, and how lookups behave (services/upc.js).
import assert from "node:assert/strict";
import { test } from "node:test";
const saved = {};
globalThis.localStorage = { getItem: (k) => saved[k] ?? null, setItem: (k, v) => { saved[k] = String(v); }, removeItem: (k) => { delete saved[k]; } };
Object.defineProperty(globalThis, "navigator", { value: { onLine: true }, configurable: true });
const { cleanRetailTitle, lookupUpc, rememberUpc } = await import("../src/services/upc.js");

test("retail titles become film titles and editions", () => {
  for (const [raw, title, edition, year = ""] of [
    // as the barcode database really returns them (Dec 24 2026)
    ["Mulholland Drive (Criterion Collection) (Blu-ray)  Criterion Collection  Mystery & Suspense", "Mulholland Drive", "Criterion Blu-ray"],
    ["Martin Scorsese s World Cinema Project (Criterion Collection) (Blu-ray)  Criterion Collection  Drama", "Martin Scorsese's World Cinema Project", "Criterion Blu-ray"],
    ["The Karate Kid Complete Series Blu-ray Steelbook - Region Free", "The Karate Kid Complete Series", "Blu-ray steelbook"],
    ["Pacific Rim (4K Ultra HD + Blu-ray)", "Pacific Rim", "4K"], ["Batman Begins [Blu-ray SteelBook]", "Batman Begins", "Blu-ray steelbook"],
    ["The Amazing Spider-Man 2", "The Amazing Spider-Man 2", ""], ["3:10 To Yuma (DVD)", "3:10 To Yuma", "DVD"],
    // films named like a label, a format or an edition
    ["The Umbrellas of Cherbourg (Criterion Collection) [Blu-ray]", "The Umbrellas of Cherbourg", "Criterion Blu-ray"],
    ["Universal Soldier [4K UHD]", "Universal Soldier", "4K"], ["Broken Arrow (Blu-ray)", "Broken Arrow", "Blu-ray"], ["The Neon Demon [Blu-ray]", "The Neon Demon", "Blu-ray"],
    ["(500) Days of Summer [Blu-ray]", "(500) Days of Summer", "Blu-ray"], ["Mission: Impossible - Fallout [4K UHD]", "Mission: Impossible - Fallout", "4K"],
    ["Thief - The Criterion Collection 4K UHD + Blu-ray", "Thief", "Criterion 4K"], ["Arrow Video: Tenebrae Limited Edition 4K UHD", "Tenebrae", "Arrow Video 4K collector's"],
    ["Oppenheimer Collectible Steelbook 4K Ultra HD Blu-ray Digital Copy", "Oppenheimer", "4K steelbook"], ["Suspiria (2018) [Blu-ray]", "Suspiria", "Blu-ray", "2018"],
    ["Blade Runner 2049 4K Ultra HD", "Blade Runner 2049", "4K"], ["Dirty Mary, Crazy Larry Blu-ray", "Dirty Mary, Crazy Larry", "Blu-ray"], ["Blu-ray", "Blu-ray", ""], ["", "", ""],
  ]) {
    const r = cleanRetailTitle(raw);
    assert.deepEqual([r.title, [r.label, r.format, ...r.pkg].filter(Boolean).join(" "), r.year], [title, edition, year], raw);
  }
});

import { parseEdition, KNOWN_LABELS } from "../src/data/copies.js";
const signal = () => new AbortController().signal;
test("a lookup waits out the per-minute limit, not the daily one", async (t) => {
  let n = 0; const waits = [];
  t.mock.method(globalThis, "fetch", async () => (n++ ? Response.json({ title: "Pacific Rim (4K Ultra HD + Blu-ray)" }) : Response.json({ error: "busy", wait: 0.01 }, { status: 429 })));
  assert.equal((await lookupUpc("1", { signal: signal(), onWait: (s) => waits.push(s) })).title, "Pacific Rim");
  assert.deepEqual([n, waits], [2, [0.01]]);
  t.mock.method(globalThis, "fetch", async () => { n++; return Response.json({ error: "used up" }, { status: 429 }); });
  await assert.rejects(lookupUpc("1", { signal: signal(), onWait() {} }), /used up/);
  assert.equal(n, 3);
});

test("a remembered disc needs no lookup and keeps the edition you left; ones saved by older builds still work", async (t) => {
  t.mock.method(globalThis, "fetch", async () => { throw new Error("offline"); });
  rememberUpc("5", { title: "Thief", year: "1981", edition: "Criterion 4K steelbook" });
  saved["shelf-upc"] = JSON.stringify({ ...JSON.parse(saved["shelf-upc"]), 6: { title: "Heat", format: "4K", label: "Warner" } });
  const [a, b] = [await lookupUpc("5", { signal: signal() }), await lookupUpc("6", { signal: signal() })];
  assert.deepEqual([a.title, a.year, a.edition, b.title, b.edition], ["Thief", "1981", "Criterion 4K steelbook", "Heat", "Warner 4K"]);
  await assert.rejects(lookupUpc("7", { signal: signal() }), /Couldn't reach/);
});

test("an edition naming any label is one copy with no leftover note", () => {
  for (const label of KNOWN_LABELS) assert.deepEqual(parseEdition(label + " 4K steelbook").map(({ id, ...c }) => c), [{ format: "4K", package: ["Steelbook"], label, note: "" }]);
});
